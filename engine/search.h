// Generalized suffix tree for the eight demonstration room labels. Each edge
// borrows a slice of a label. Unique final symbols keep suffixes distinct.
typedef struct Branch {
  const char *text;
  int length, matches;
  struct Branch *next, *child;
} Branch;
static Branch branches[256];
static int allocated;
static Branch *branch(const char *s, int n, int bit) {
  assert(allocated < 256);
  Branch *b = &branches[allocated++];
  b->text = s;
  b->length = n;
  b->matches = bit;
  return b;
}
static void add_suffix(Branch *parent, const char *s, int n, int bit) {
  parent->matches |= bit;
  Branch **link = &parent->child;
  while (*link && (*link)->text[0] != s[0])
    link = &(*link)->next;
  Branch *old = *link;
  if (!old) {
    *link = branch(s, n, bit);
    return;
  }
  int k = 0;
  while (k < n && k < old->length && old->text[k] == s[k])
    k++;
  if (k < old->length) {
    Branch *split = branch(s, k, old->matches);
    split->child = old;
    split->next = old->next;
    old->next = NULL;
    old->text += k;
    old->length -= k;
    *link = split;
  }
  assert(k < n);
  add_suffix(*link, s + k, n - k, bit);
}
static void search_rooms(void) {
  const char *labels[] = {"r1 ashoka!",   "r2 banyan@", "r3 cedar#",
                          "r4 deodar$",   "r5 elm%",    "r6 fig^",
                          "r7 gulmohar&", "r8 honge*"};
  Branch *b = branch(NULL, 0, 0);
  for (int i = 0; i < N; i++)
    for (const char *p = labels[i]; *p; p++)
      add_suffix(b, p, (int)strlen(p), 1 << i);
  int ch, depth = 0, visits = 0;
  Branch *trace[256]; int matched[256] = {0};
  while ((ch = getchar()) != EOF) {
    if (ch == '\n')
      break;
    if (depth == b->length) {
      b = b->child;
      depth = 0;
      while (b && b->text[0] != ch)
        b = b->next;
      if (!b)
        break;
      trace[visits++] = b;
    }
    if (b->text[depth++] != ch) {
      b = NULL;
      break;
    }
    if (visits) matched[visits-1] = depth;
  }
  printf("{\"mask\":%d,\"nodes\":%d,\"edges\":%d,\"trace\":[", b ? b->matches : 0, allocated, visits);
  for(int i=0;i<visits;i++) printf("%s{\"edge\":\"%.*s\",\"matched\":%d,\"mask\":%d}",i?",":"",trace[i]->length,trace[i]->text,matched[i],trace[i]->matches);
  printf("]}\n");
}
