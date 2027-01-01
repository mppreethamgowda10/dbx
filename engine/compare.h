// Seat local demand first. Then fill gaps in room order or by proximity.
// Both heuristics process step-free demand first within each pass.
static int initial[V][V];
static void greedy(int nearest) {
  for (int pass = 0; pass < 2; pass++)
    for (int k = 1; k >= 0; k--)
      for (int i = k; i < 2 * N; i += 2) {
        while (cap[S][i]) {
          int best = -1;
          for (int j = 2 * N; j < 4 * N; j++) {
            if (!cap[j][T] || !cap[i][j] ||
                ((i / 2 != (j - 2 * N) / 2) != pass))
              continue;
            if (best < 0 || (nearest && price[i][j] < price[i][best]))
              best = j;
          }
          if (best < 0)
            break;
          int f = cap[S][i] < cap[best][T] ? cap[S][i] : cap[best][T];
          cap[S][i] -= f;
          cap[best][T] -= f;
          cap[best][i] += f;
        }
      }
}
static void compare(void) {
  memcpy(initial, cap, sizeof cap);
  printf("{\"comparison\":[");
  for (int mode = 0; mode < 3; mode++) {
    double times[21];
    for (int run = 0; run < 21; run++) {
      memcpy(cap, initial, sizeof cap);
      memset(pot, 0, sizeof pot);
      rounds = relax = links = cuts = pops = 0;
      struct timespec begin, end;
      clock_gettime(CLOCK_MONOTONIC, &begin);
      if (mode == 2) {
        while (augment()) {
        }
      } else
        greedy(mode);
      clock_gettime(CLOCK_MONOTONIC, &end);
      double us = 1e6 * (end.tv_sec - begin.tv_sec) +
                  (end.tv_nsec - begin.tv_nsec) / 1000.;
      int p = run;
      while (p && times[p - 1] > us) {
        times[p] = times[p - 1];
        p--;
      }
      times[p] = us;
    }
    int total = 0, moved = 0, travel = 0, excluded = 0;
    for (int i = 0; i < 2 * N; i++) {
      if (i % 2)
        excluded += cap[S][i];
      for (int j = 2 * N; j < 4 * N; j++) {
        int f = cap[j][i];
        total += f;
        if (price[i][j]) {
          moved += f;
          travel += f * (price[i][j] - 2000000);
        }
      }
    }
    printf(
        "%s{\"flow\":%d,\"moves\":%d,\"walk\":%d,\"excluded\":%d,\"us\":%.2f,\"assignments\":[",
        mode ? "," : "", total, moved, travel, excluded, times[10]);
    // Positive reverse capacity records final flow, including local seats.
    // Each endpoint encodes 2 * room + class (1 means step-free).
    int first = 1;
    for (int i = 0; i < 2 * N; i++)
      for (int j = 2 * N; j < 4 * N; j++) {
        int count = cap[j][i];
        if (!count)
          continue;
        int meters = price[i][j] ? price[i][j] - 2000000 : 0;
        printf("%s[%d,%d,%d,%d]", first ? "" : ",", i, j - 2 * N, count, meters);
        first = 0;
      }
    printf("]}");
  }
  printf("],");
}
