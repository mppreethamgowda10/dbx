#define _POSIX_C_SOURCE 200809L
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#define N 8
#define V (4 * N + 2)
#define S (V - 2)
#define T (V - 1)
#define INF 1000000000
#include "heap.h"
#include "schedule.h"
// Two demand classes per origin and two seat classes per destination.
static int cap[V][V], price[V][V], pot[V], prev[V], dist[V], rounds, relax;
static void edge(int a, int b, int limit, int cost) {
  cap[a][b] = limit;
  price[a][b] = cost;
  price[b][a] = -cost;
}
static int augment(void) {
  memset(nodes, 0, sizeof nodes);
  root = NULL;
  for (int i = 0; i < V; i++)
    dist[i] = INF;
  dist[S] = 0;
  decrease(S, 0);
  while (root) {
    int u = extract();
    for (int v = 0; v < V; v++)
      if (cap[u][v]) {
        int w = price[u][v] + pot[u] - pot[v];
        assert(w >= 0);
        if (dist[u] + w < dist[v]) {
          dist[v] = dist[u] + w;
          prev[v] = u;
          decrease(v, dist[v]);
          relax++;
        }
      }
  }
  if (dist[T] == INF)
    return 0;
  for (int i = 0; i < V; i++)
    if (dist[i] < INF)
      pot[i] += dist[i];
  int f = INF;
  for (int v = T; v != S; v = prev[v])
    if (cap[prev[v]][v] < f)
      f = cap[prev[v]][v];
  for (int v = T; v != S; v = prev[v]) {
    cap[prev[v]][v] -= f;
    cap[v][prev[v]] += f;
  }
  rounds++;
  return f;
}
#include "compare.h"
#include "explain.h"
#include "manifest.h"
static int readnum(int high) {
  int n;
  if (scanf("%d", &n) != 1 || n < 0 || n > high)
    exit(2);
  return n;
}
#include "applications.h"
#include "search.h"
#include "range.h"
#include "demonstration.h"
int main(int argc, char **argv) {
  if (argc == 2 && !strcmp(argv[1], "demo")) return demonstration();
  if (argc == 2 && !strcmp(argv[1], "range")) return range_lab();
  if (argc == 2) {
    if (!strcmp(argv[1], "rail"))
      return rail(0);
    if (!strcmp(argv[1], "coach")) return rail(1);
  }
  if (argc == 2 && strcmp(argv[1], "search") == 0) {
    search_rooms();
    return 0;
  }
  int slot = readnum(2), mask = readnum(255), seats[N], step[N], d[N][3],
      a[N][3];
  int x[] = {118, 338, 557, 765, 118, 338, 557, 765},
      y[] = {104, 104, 104, 104, 314, 314, 314, 314};
  int demand = 0, flow = 0, walk = 0, moves = 0, miss[2] = {0}, used[N] = {0},
      special[N] = {0};
  for (int i = 0; i < N; i++) {
    seats[i] = readnum(500);
    step[i] = readnum(seats[i]);
    for (int t = 0; t < 3; t++) {
      d[i][t] = readnum(500);
      a[i][t] = readnum(d[i][t]);
      insert_event(3 * i + t, d[i][t]);
    }
    if (mask >> i & 1)
      reserve(i * 3 + slot, i * 3 + slot + 1);
  }
  // One extra move costs more than any possible total walking difference.
  for (int i = 0; i < N; i++) {
    demand += d[i][slot];
    edge(S, 2 * i, d[i][slot] - a[i][slot], 0);
    edge(S, 2 * i + 1, a[i][slot], 0);
    int open = !overlap(tree, 3 * i + slot, 3 * i + slot + 1);
    edge(2 * N + 2 * i, T, open * (seats[i] - step[i]), 0);
    edge(2 * N + 2 * i + 1, T, open * step[i], 0);
    for (int j = 0; j < N; j++) {
      int meters = (abs(x[i] - x[j]) + abs(y[i] - y[j])) / 2;
      for (int k = 0; k < 2; k++)
        for (int z = k; z < 2; z++)
          edge(2 * i + k, 2 * N + 2 * j + z, 5000,
               i == j ? 0 : 2000000 + meters);
    }
  }
  compare();
  for (int j = 2 * N; j < 4 * N; j++)
    flow += cap[T][j];
  explain(flow);
  manifest();
  printf("\"routes\":[");
  int first = 1;
  for (int i = 0; i < 2 * N; i++) {
    miss[i % 2] += cap[S][i];
    for (int j = 0; j < 2 * N; j++) {
      int count = cap[2 * N + j][i];
      if (!count)
        continue;
      used[j / 2] += count;
      special[j / 2] += count * (i % 2);
      if (i / 2 != j / 2) {
        moves += count;
        int m = price[i][2 * N + j] - 2000000;
        walk += count * m;
        printf("%s[%d,%d,%d,%d,%d]", first ? "" : ",", i / 2, j / 2, count,
               i % 2, m);
        first = 0;
      }
    }
  }
  printf("],\"rooms\":[");
  int before = 0, after;
  for (int i = 0; i < N; i++)
    before = update(before, 0, N, i, seats[i] - d[i][slot]);
  after = before;
  for (int i = 0; i < N; i++) {
    int free = (mask >> i & 1 ? 0 : seats[i]) - used[i];
    assert(free >= 0 && special[i] <= step[i]);
    if (free != seats[i] - d[i][slot])
      after = update(after, 0, N, i, free);
    printf("%s[%d,%d,%d]", i ? "," : "", used[i], special[i],
           cap[S][2 * i] + cap[S][2 * i + 1]);
  }
  printf("],\"versions\":[%d,%d],\"nodes\":%d,\"events\":[", seg[before].sum,
         seg[after].sum, nseg);
  for (int t = 0; t < 3; t++)
    printf("%s%d", t ? "," : "", event_total(t));
  printf("],\"demand\":%d,\"flow\":%d,\"moves\":%d,\"walk\":%d,\"miss\":[%d,%d]"
         ",\"rounds\":%d,\"relax\":%d,\"links\":%d,\"cuts\":%d,\"pops\":%d,"
         "\"visits\":%d,\"rotations\":%d}\n",
         demand, flow, moves, walk, miss[0], miss[1], rounds, relax, links,
         cuts, pops, visits, rotations);
  return 0;
}
