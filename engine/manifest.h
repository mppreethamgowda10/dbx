// Assign contiguous, one-based ranges inside each origin and destination class.
// Request and seat identities are synthetic. Counts come from the final flow.
static void manifest(void) {
  int seat[2 * N] = {0}, first = 1;
  printf("\"manifest\":[");
  for (int u = 0; u < 2 * N; u++) {
    int next = 1;
    for (int v = 0; v < 2 * N; v++) {
      int n = cap[v + 2 * N][u];
      if (!n)
        continue;
      assert((u % 2) <= (v % 2));
      printf("%s[%d,%d,%d,%d,%d]", first ? "" : ",", u, next, v, seat[v] + 1,
             n);
      first = 0;
      next += n;
      seat[v] += n;
      assert(seat[v] <= initial[v + 2 * N][T]);
    }
    if (cap[S][u]) {
      printf("%s[%d,%d,-1,0,%d]", first ? "" : ",", u, next, cap[S][u]);
      first = 0;
    }
    assert(next - 1 + cap[S][u] == initial[S][u]);
  }
  printf("],");
}
