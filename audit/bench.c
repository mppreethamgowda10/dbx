// White-box, unique numeric key probes on DBX's actual materialized layout.
#include "../studio/c-only/mutable.c"
#include <assert.h>
#define Q 512
typedef struct {
  size_t comparisons, nodes;
} Count;
static volatile size_t sink;
static size_t probe(DbxIndex *x, double key, int method, Count *c) {
  if (!method) {
    for (size_t i = 0; i < x->count; i++) {
      c->comparisons++;
      if (x->rows[i].values[0].number == key)
        return i;
    }
  } else if (method == 1) {
    uint32_t h = dbx_hash_value(dbx_int(key));
    for (int i = x->heads[h % x->buckets]; i >= 0; i = x->links[i]) {
      c->nodes++;
      c->comparisons++;
      if (x->rows[i].values[0].number == key)
        return (size_t)i;
    }
  } else {
    BNode *p = x->root;
    while (!p->leaf) {
      c->nodes++;
      int j = 0;
      while (j < p->n) {
        c->comparisons++;
        if (key < p->keys[j])
          break;
        j++;
      }
      p = p->child[j];
    }
    c->nodes++;
    for (int j = 0; j < p->n; j++) {
      c->comparisons++;
      if (p->keys[j] == key)
        return p->ids[j];
    }
  }
  return SIZE_MAX;
}
static unsigned state = 2026;
static unsigned next_random(void) {
  state ^= state << 13;
  state ^= state >> 17;
  return state ^= state << 5;
}
static void trial(int n) {
  DbxVersion *r = calloc(n, sizeof *r);
  assert(r);
  for (int i = 0; i < n; i++) {
    int j = next_random() % (i + 1);
    r[i].values[0] = r[j].values[0];
    r[j].values[0] = dbx_int(i);
  }
  DbxIndex *x = dbx_index_build(r, n, 0, DBX_INT);
  assert(x && dbx_tree_valid(x, n));
  int q[Q];
  size_t oracle[Q];
  for (int i = 0; i < Q; i++) {
    int id = next_random() % n;
    q[i] = i % 4 ? (int)r[id].values[0].number : n + id;
    oracle[i] = i % 4 ? (size_t)id : SIZE_MAX;
  }
  size_t bytes[] = {0, (x->buckets + n) * sizeof(int),
                    x->stats.bplus_nodes * sizeof(BNode)};
  const char *names[] = {"scan", "hash", "bplus"};
  for (int k = 0; k < 3; k++) {
    double ns[7] = {0};
    Count c = {0};
    for (int i = 0; i < Q; i++)
      assert(probe(x, q[i], k, &c) == oracle[i]);
    for (int j = 0; j < 7; j++) {
      c = (Count){0};
      size_t sum = 0;
      double begin = dbx_clock_ms();
      for (int i = 0; i < Q; i++)
        sum += probe(x, q[i], k, &c);
      double took = (dbx_clock_ms() - begin) * 1e6 / Q;
      sink = sum + c.nodes + c.comparisons;
      int pos = j;
      while (pos && ns[pos - 1] > took) {
        ns[pos] = ns[pos - 1];
        pos--;
      }
      ns[pos] = took;
    }
    printf("%d,%s,%.2f,%.3f,%.3f,%zu,%zu\n", n, names[k], ns[3],
           (double)c.comparisons / Q, (double)c.nodes / Q, bytes[k],
           sizeof(*r) * n);
  }
  dbx_index_free(x);
  free(r);
}
int main(void) {
  puts("records,method,median_ns_per_query,comparisons_per_query,index_nodes_"
       "per_query,index_bytes,shared_row_bytes");
  trial(100);
  trial(1000);
  trial(10000);
  trial(100000);
}
