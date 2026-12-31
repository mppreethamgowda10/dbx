// Native mutable snapshot build. Compile this in place of indexes.c.
// Keep row offsets stable until the entire snapshot is freed.
#include "dbx.h"
#define dbx_index_build build_snapshot
#include "indexes.c"
#undef dbx_index_build
#include "mutable.h"

static double minimum(BNode *n) {
  while (!n->leaf)
    n = n->child[0];
  return n->keys[0];
}
static void separators(BNode *n) {
  for (int j = 0; j < n->n; j++)
    n->keys[j] = minimum(n->child[j + 1]);
}
// Pool the adjacent pair. Share if both can satisfy occupancy, else coalesce.
static void repair(DbxIndex *x, BNode *parent, int k) {
  BNode *a = parent->child[k], *b = parent->child[k + 1];
  int branch = !a->leaf, left = a->n + branch, total = left + b->n + branch;
  int merge = total < ORDER, cut = merge ? total : total / 2;
  BNode *children[2 * ORDER];
  double keys[2 * ORDER];
  size_t ids[2 * ORDER];
  for (int i = 0; i < total; i++) {
    BNode *s = i < left ? a : b;
    int j = i < left ? i : i - left;
    if (branch)
      children[i] = s->child[j];
    else {
      keys[i] = s->keys[j];
      ids[i] = s->ids[j];
    }
  }
  for (int i = 0; i < total; i++) {
    BNode *d = i < cut ? a : b;
    int j = i < cut ? i : i - cut;
    if (branch)
      d->child[j] = children[i];
    else {
      d->keys[j] = keys[i];
      d->ids[j] = ids[i];
    }
  }
  a->n = cut - branch;
  if (branch)
    separators(a);
  if (!merge) {
    b->n = total - cut - branch;
    if (branch)
      separators(b);
    return;
  }
  if (!branch) {
    a->next = b->next;
    x->stats.bplus_leaves--;
  }
  free(b);
  x->stats.bplus_nodes--;
  for (int i = k + 1; i < parent->n; i++)
    parent->child[i] = parent->child[i + 1];
  parent->child[parent->n--] = NULL;
}
static int erase(BNode *n, DbxIndex *x, double key, size_t id) {
  if (n->leaf) {
    for (int j = 0; j < n->n; j++)
      if (n->keys[j] == key && n->ids[j] == id) {
        --n->n;
        for (int i = j; i < n->n; i++) {
          n->keys[i] = n->keys[i + 1];
          n->ids[i] = n->ids[i + 1];
        }
        return 1;
      }
    return 0;
  }
  for (int j = 0; j <= n->n; j++) {
    if (j < n->n && key > n->keys[j])
      continue;
    if (j && key < n->keys[j - 1])
      break;
    BNode *c = n->child[j];
    if (!erase(c, x, key, id))
      continue;
    if (c->n + (int)!c->leaf < ORDER / 2)
      repair(x, n, j ? j - 1 : 0);
    separators(n);
    return 1;
  }
  return 0;
}
static void unskip(DbxIndex *x, double key, size_t id) {
  SkipNode *p = &x->head, *victim = NULL;
  for (int l = LEVELS - 1; l >= 0; l--) {
    SkipNode *q;
    while ((q = p->next[l]) && (q->key < key || (q->key == key && q->row < id)))
      p = q;
    if (q && q->row == id) {
      victim = q;
      p->next[l] = q->next[l];
    }
  }
  free(victim);
  while (x->stats.skip_levels && !x->head.next[x->stats.skip_levels - 1])
    x->stats.skip_levels--;
}
static int untrie(DbxIndex *x, TrieNode *n, const unsigned char *s, size_t id) {
  if (!*s) {
    for (size_t j = 0; j < n->rows.count; j++)
      if (n->rows.items[j] == id) {
        n->rows.items[j] = n->rows.items[--n->rows.count];
        return 1;
      }
    return 0;
  }
  TrieEdge **e = &n->edges;
  while (*e && (*e)->ch != *s)
    e = &(*e)->next;
  if (!*e || !untrie(x, (*e)->node, s + 1, id))
    return 0;
  TrieEdge *old = *e;
  if (!old->node->edges && !old->node->rows.count) {
    *e = old->next;
    trie_free(old->node);
    free(old);
    x->stats.trie_nodes--;
  }
  return 1;
}
int dbx_index_remove(DbxIndex *x, size_t id) {
  if (!x || id >= x->count)
    return 0;
  DbxValue v = x->rows[id].values[x->col];
  int *ref = &x->heads[dbx_hash_value(v) % x->buckets];
  while (*ref >= 0 && (size_t)*ref != id)
    ref = &x->links[*ref];
  if (*ref < 0)
    return 0;
  if (v.type != DBX_NULL) {
    if (x->trie) {
      if (!untrie(x, x->trie, (const unsigned char *)v.text, id))
        return 0;
    } else {
      if (!erase(x->root, x, v.number, id))
        return 0;
      unskip(x, v.number, id);
      if (!x->root->leaf && !x->root->n) {
        BNode *old = x->root;
        x->root = old->child[0];
        free(old);
        x->stats.bplus_nodes--;
      }
    }
  }
  if (ref != &x->heads[dbx_hash_value(v) % x->buckets] || x->links[id] >= 0)
    x->stats.hash_collisions--;
  *ref = x->links[id];
  x->links[id] = -1;
  x->stats.records--;
  // Shared Bloom bits must survive removal.
  return 1;
}

typedef struct {
  BNode *last;
  int depth;
  size_t nodes, leaves, records;
  double prev;
} Check;
static int verify_node(BNode *n, int depth, Check *c, double *first) {
  if (!n || depth > 64 || n->n >= ORDER ||
      n->n < (depth ? ORDER / 2 - !n->leaf : !n->leaf))
    return 0;
  c->nodes++;
  if (n->leaf) {
    if (c->last && (c->last->next != n || depth != c->depth))
      return 0;
    c->last = n;
    c->depth = depth;
    c->leaves++;
    *first = n->n ? n->keys[0] : 0;
    for (int i = 0; i < n->n; i++) {
      if (c->records && n->keys[i] < c->prev)
        return 0;
      c->records++;
      c->prev = n->keys[i];
    }
    return 1;
  }
  for (int i = 0; i <= n->n; i++) {
    double f;
    if (!verify_node(n->child[i], depth + 1, c, &f))
      return 0;
    if (!i)
      *first = f;
    else if (f != n->keys[i - 1])
      return 0;
  }
  return 1;
}
int dbx_tree_valid(DbxIndex *x, size_t nonnull) {
  Check c = {0};
  double first;
  return x && verify_node(x->root, 0, &c, &first) && !c.last->next &&
         c.nodes == x->stats.bplus_nodes && c.leaves == x->stats.bplus_leaves &&
         c.records == nonnull;
}

// Refuse to publish an invalid materialized native index.
DbxIndex *dbx_index_build(const DbxVersion *rows, size_t count, int col,
                          DbxType type) {
  DbxIndex *x = build_snapshot(rows, count, col, type);
  if (!x || type == DBX_STRING)
    return x;
  size_t entries = 0;
  for (size_t i = 0; i < count; i++)
    entries += rows[i].values[col].type != DBX_NULL;
  if (dbx_tree_valid(x, entries))
    return x;
  dbx_index_free(x);
  return NULL;
}
