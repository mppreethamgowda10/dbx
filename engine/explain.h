// Replay outside benchmark timings. After the final failed search, finite
// reduced distances identify the source side of a minimum cut.
static void explain(int expected) {
  memcpy(cap, initial, sizeof cap);
  memset(pot, 0, sizeof pot);
  rounds = relax = links = cuts = pops = 0;
  int seated = 0;
  printf("\"paths\":[");
  for (int f; (f = augment());) {
    int path[V], len = 0;
    for (int u = T; u != S; u = prev[u])
      path[len++] = u;
    printf("%s[%d,%d", seated ? "," : "", f, S);
    while (len)
      printf(",%d", path[--len]);
    printf("]");
    seated += f;
  }
  int bound = 0, blocked = 0, available = 0;
  for (int u = 0; u < V; u++)
    if (dist[u] < INF) {
      for (int v = 0; v < V; v++)
        if (dist[v] == INF)
          bound += initial[u][v];
      if (u < 2 * N)
        blocked += initial[S][u];
      else if (u < S)
        available += initial[u][T];
    }
  assert(bound == expected && seated == expected);
  printf("],\"cut\":{\"bound\":%d,\"demand\":%d,\"available\":%d},", bound,
         blocked, available);
}
