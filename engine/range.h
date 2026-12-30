// Compare prebuilt representations. Count reads and writes of aggregate cells.
static int range_lab(void) {
  int lo, hi, writes, a[16], p[17] = {0}, t[32] = {0}, cost[3] = {0};
  if (scanf("%d%d%d", &lo, &hi, &writes) != 3 || lo < 1 || hi > 16 || lo > hi ||
      writes < 0 || writes > 100)
    return 2;
  for (int i = 0; i < 16; i++) {
    if (scanf("%d", &a[i]) != 1 || a[i] < 0 || a[i] > 999)
      return 2;
    t[16 + i] = a[i];
    p[i + 1] = p[i] + a[i];
  }
  for (int i = 15; i; i--)
    t[i] = t[i * 2] + t[i * 2 + 1];
  printf("{\"tree\":[0");
  for (int i = 1; i < 32; i++)
    printf(",%d", t[i]);
  printf("],\"path\":[");
  int sum = 0;
  for (int op = -1; op < 100; op++) {
    if (op >= 0 && (op + 1) * writes / 100 > op * writes / 100) {
      int k = (op * 7 + op / 3) % 16;
      a[k]++;
      cost[0] += 2;
      for (int j = k + 1; j <= 16; j++) {
        p[j]++;
        cost[1] += 2;
      }
      for (int j = k + 16; j; j /= 2) {
        t[j]++;
        cost[2] += 2;
      }
      continue;
    }
    int scan = 0, seg = 0;
    for (int j = lo - 1; j < hi; j++) {
      scan += a[j];
      cost[0]++;
    }
    int pref = p[hi] - p[lo - 1];
    cost[1] += 2;
    for (int l = 15 + lo, r = 16 + hi; l < r; l /= 2, r /= 2) {
      int ids[2], n = 0;
      if (l % 2)
        ids[n++] = l++;
      if (r % 2)
        ids[n++] = --r;
      for (int j = 0; j < n; j++) {
        if (op < 0)
          printf("%s%d", cost[2] ? "," : "", ids[j]);
        seg += t[ids[j]];
        cost[2]++;
      }
    }
    if (scan != seg || scan != pref)
      return 3;
    if (op < 0) {
      sum = scan;
      memset(cost, 0, sizeof cost);
    }
  }
  printf("],\"sum\":%d,\"cost\":[%d,%d,%d]}", sum, cost[0], cost[1], cost[2]);
  return 0;
}
