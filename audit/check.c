#include "../studio/c-only/mutable.c"
#include <assert.h>
#define V 66
#include "../engine/heap.h"
static unsigned seed = 91377;
static unsigned rnd(void) {
  seed = 1664525u * seed + 1013904223u;
  return seed;
}
static void heap_test(void) {
  for (int round = 0; round < 100; round++) {
    memset(nodes, 0, sizeof nodes);
    root = NULL;
    int active[V] = {0};
    for (int i = 0; i < V; i++) {
      active[i] = 1;
      decrease(i, rnd() % 10000);
    }
    for (int j = 0; j < V; j++) {
      for (int k = 0; k < 10; k++) {
        int i = rnd() % V;
        if (active[i])
          decrease(i, nodes[i].key - 1 - (int)(rnd() % 3000));
      }
      int expected = root->key;
      int id = extract();
      assert(active[id]);
      active[id] = 0;
      for (int i = 0; i < V; i++)
        assert(!active[i] || expected <= nodes[i].key);
    }
    assert(!root);
    decrease(1, 2);
    decrease(2, 3);
    assert(extract() == 1 && extract() == 2 && !root);
  }
  assert(cuts > 0 && links > 0);
  printf("Heap: %d pops, %d cuts\n", pops, cuts);
}
#define N 512
static void numeric(int mode) {
  DbxVersion *rows = calloc(N, sizeof *rows);
  assert(rows);
  int ids[N], alive[N] = {0};
  for (int i = 0; i < N; i++) {
    ids[i] = i;
    alive[i] = 1;
    rows[i].values[0] = dbx_int(mode == 0   ? i
                                : mode == 1 ? N - i
                                : mode == 2 ? 5
                                            : (int)(rnd() % 143) - 70);
  }
  DbxIndex *x = dbx_index_build(rows, N, 0, DBX_INT);
  assert(x && dbx_tree_valid(x, N));
  for (int i = N - 1; i > 0; i--) {
    int j = rnd() % (i + 1), v = ids[j];
    ids[j] = ids[i];
    ids[i] = v;
  }
  for (int i = 0; i < N; i++) {
    int id = ids[i];
    double key = rows[id].values[0].number;
    assert(dbx_index_remove(x, id) && !dbx_index_remove(x, id));
    alive[id] = 0;
    assert(dbx_tree_valid(x, N - i - 1));
    double lo = key - (rnd() % 12), hi = key + (rnd() % 12);
    for (int path = 0; path < 3; path++) {
      DbxIds hit = {0};
      int seen[N] = {0};
      assert(path == 2 ? dbx_index_equal(x, dbx_int(key), &hit)
                       : dbx_index_range(x, lo, hi, path, &hit));
      for (size_t j = 0; j < hit.count; j++) {
        size_t r = hit.items[j];
        assert(r < N && !seen[r]);
        seen[r] = 1;
      }
      for (int j = 0; j < N; j++) {
        double v = rows[j].values[0].number;
        assert(seen[j] ==
               (alive[j] && (path == 2 ? v == key : lo <= v && v <= hi)));
      }
      dbx_ids_free(&hit);
    }
  }
  assert(x->root->leaf && !x->root->n && !x->stats.hash_collisions);
  dbx_index_free(x);
  free(rows);
}
static void prefixes(void) {
  DbxVersion *rows = calloc(N, sizeof *rows);
  assert(rows);
  for (int i = 0; i < N; i++)
    rows[i].values[0] = dbx_int(i);
  for (int n = 1; n <= N; n++) {
    DbxIndex *x = dbx_index_build(rows, n, 0, DBX_INT);
    assert(x);
    DbxIds a = {0};
    assert(dbx_index_range(x, n - 1, n - 1, 0, &a) && a.count == 1 &&
           a.items[0] == (size_t)n - 1);
    dbx_ids_free(&a);
    assert(dbx_index_range(x, 3, 2, 0, &a) && !a.count);
    if (n == 8) {
      assert(!x->root->leaf && x->root->n == 1);
      x->root->keys[0]++;
      assert(!dbx_tree_valid(x, n));
      x->root->keys[0]--;
      x->root->child[0]->next = NULL;
      assert(!dbx_tree_valid(x, n));
    }
    if (n == 9) {
      // 4/5 split. Left loses one and borrows from right, then merges at 3/4.
      assert(dbx_index_remove(x, 0) && dbx_tree_valid(x, 8) &&
             x->root->n == 1 && !x->root->leaf);
      assert(dbx_index_remove(x, 1) && dbx_tree_valid(x, 7) && x->root->leaf);
    }
    dbx_index_free(x);
  }
  free(rows);
}
static void strings(void) {
  DbxVersion *r = calloc(5, sizeof *r);
  const char *words[] = {"", "a", "ab", "ab", "abc"};
  for (int i = 0; i < 5; i++)
    r[i].values[0] = dbx_text(words[i]);
  DbxIndex *x = dbx_index_build(r, 5, 0, DBX_STRING);
  for (int i = 0; i < 5; i++) {
    DbxIds out = {0};
    assert(dbx_index_prefix(x, words[i], &out) && out.count == (size_t)(5 - i));
    dbx_ids_free(&out);
    assert(dbx_index_remove(x, i));
  }
  assert(x->stats.trie_nodes == 1);
  dbx_index_free(x);
  free(r);
}
static void bloom(void) {
  DbxVersion *r = calloc(1024, sizeof *r);
  for (int i = 0; i < 1024; i++)
    r[i].values[0] = dbx_int(i);
  DbxIndex *x = dbx_index_build(r, 1024, 0, DBX_INT);
  assert(x && x->stats.hash_collisions);
  int fp = 0;
  for (int i = 0; i < 11024; i++) {
    DbxValue v = dbx_int(i);
    uint32_t h = dbx_hash_value(v);
    int maybe = 1;
    for (int j = 0; j < 3; j++) {
      size_t b = bloom_bit(h, j);
      if (!(x->bloom[b / 8] & (1u << (b % 8))))
        maybe = 0;
    }
    DbxIds a = {0};
    assert(dbx_index_equal(x, v, &a));
    if (i < 1024)
      assert(maybe && a.count == 1 && a.items[0] == (size_t)i);
    else {
      fp += maybe;
      assert(!a.count);
    }
    dbx_ids_free(&a);
  }
  printf("Bloom: %d/10000 absent keys passed, zero false results, %zu "
         "collisions\n",
         fp, x->stats.hash_collisions);
  assert(fp && fp < 1000);
  dbx_index_free(x);
  free(r);
}
int main(void) {
  heap_test();
  prefixes();
  strings();
  bloom();
  for (int i = 0; i < 18; i++)
    numeric(i);
  puts("9216 deletions checked against scan; tree, skip list, hash, trie "
       "passed");
}
