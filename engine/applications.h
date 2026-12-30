// Independent planning models. Input: resource count, row count, integer
// records.
static int required(int max) {
  int n = readnum(max);
  if (!n)
    exit(2);
  return n;
}
static int rail(void) {
  int seats = required(24), n = required(32), busy[24] = {0}, filled = 0,
      checks = 0;
  printf("{\"rows\":[");
  for (int i = 0; i < n; i++) {
    int a = required(8), b = required(8), group = required(24);
    if (a >= b)
      return 2;
    unsigned legs = ((1u << (b - a)) - 1) << (a - 1);
    int run = 0, start = 0;
    for (int j = 0; j < seats; j++) {
      checks++;
      run = busy[j] & legs ? 0 : run + 1;
      if (run == group) {
        start = j - group + 2;
        break;
      }
    }
    if (start) {
      for (int j = start - 1; j < start - 1 + group; j++)
        busy[j] |= legs;
      filled += group;
    }
    printf("%s[%d,%d,%d,%d]", i ? "," : "", a, b, group, start);
  }
  printf("],\"map\":[");
  for (int j = 0; j < seats; j++)
    printf("%s%d", j ? "," : "", busy[j]);
  printf("],\"filled\":%d,\"checks\":%d}", filled, checks);
  return 0;
}
