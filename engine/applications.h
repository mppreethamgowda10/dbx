static int required(int max) {
  int n = readnum(max);
  if (!n)
    exit(2);
  return n;
}
// rail: width, count, then (origin, destination, size).
// coach: width, count, coaches, then (origin, destination, size, reserved
// start). A nonzero start protects an unchanged booking during cancellation or
// editing.
static int rail(int protected_mode) {
  int width = required(24), n = required(32),
      coaches = protected_mode ? required(4) : 1;
  int seats = width * coaches, filled = 0, checks = 0;
  unsigned busy[96] = {0};
  struct Trip {
    int a, b, size, start;
    unsigned legs;
  } t[32];
  for (int i = 0; i < n; i++) {
    struct Trip *p = t + i;
    p->a = required(8);
    p->b = required(8);
    p->size = required(24);
    p->start = protected_mode ? readnum(seats) : 0;
    if (p->a >= p->b)
      return 2;
    p->legs = ((1u << (p->b - p->a)) - 1) << (p->a - 1);
    if (!p->start)
      continue;
    int begin = p->start - 1;
    if (begin % width + p->size > width)
      return 2;
    for (int j = begin; j < begin + p->size; j++) {
      if (busy[j] & p->legs)
        return 2;
      busy[j] |= p->legs;
    }
  }
  printf("{\"rows\":[");
  for (int i = 0; i < n; i++) {
    struct Trip p = t[i];
    if (!p.start) {
      int run = 0;
      for (int j = 0; j < seats; j++) {
        if (j % width == 0)
          run = 0;
        checks++;
        run = (busy[j] & p.legs) ? 0 : run + 1;
        if (run == p.size) {
          p.start = j - p.size + 2;
          for (int k = p.start - 1; k <= j; k++)
            busy[k] |= p.legs;
          break;
        }
      }
    }
    if (p.start)
      filled += p.size;
    printf("%s[%d,%d,%d,%d]", i ? "," : "", p.a, p.b, p.size, p.start);
  }
  printf("],\"map\":[");
  for (int j = 0; j < seats; j++)
    printf("%s%u", j ? "," : "", busy[j]);
  printf("],\"filled\":%d,\"checks\":%d}", filled, checks);
  return 0;
}
