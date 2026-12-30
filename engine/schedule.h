// Immutable segment tree over rooms. Node zero represents an empty subtree.
typedef struct {
  int left, right, sum;
} Segment;
static Segment seg[65];
static int nseg;
static int update(int old, int lo, int hi, int pos, int value) {
  int n = ++nseg;
  seg[n] = seg[old];
  if (hi - lo == 1)
    seg[n].sum = value;
  else {
    int mid = (lo + hi) / 2;
    if (pos < mid)
      seg[n].left = update(seg[n].left, lo, mid, pos, value);
    else
      seg[n].right = update(seg[n].right, mid, hi, pos, value);
    seg[n].sum = seg[seg[n].left].sum + seg[seg[n].right].sum;
  }
  return n;
}
// Left-leaning red-black tree of half-open closure intervals.
typedef struct Interval {
  struct Interval *l, *r;
  int start, end, max, red;
} Interval;
static Interval pool[N], *tree;
static int cnt, visits, rotations;
static int red(Interval *t) { return t && t->red; }
static Interval *pull(Interval *t) {
  t->max = t->end;
  if (t->l && t->l->max > t->max)
    t->max = t->l->max;
  if (t->r && t->r->max > t->max)
    t->max = t->r->max;
  return t;
}
static Interval *insert(Interval *t, int s, int e) {
  if (!t) {
    t = &pool[cnt++];
    t->start = s;
    t->max = t->end = e;
    t->red = 1;
    return t;
  }
  if (s < t->start)
    t->l = insert(t->l, s, e);
  else
    t->r = insert(t->r, s, e);
  if (red(t->r) && !red(t->l)) {
    Interval *p = t->r;
    t->r = p->l;
    p->l = pull(t);
    p->red = t->red;
    t->red = 1;
    t = p;
    rotations++;
  }
  if (red(t->l) && red(t->l->l)) {
    Interval *p = t->l;
    t->l = p->r;
    p->r = pull(t);
    p->red = t->red;
    t->red = 1;
    t = p;
    rotations++;
  }
  if (red(t->l) && red(t->r)) {
    t->red = !t->red;
    t->l->red = t->r->red = 0;
  }
  return pull(t);
}
static void reserve(int s, int e) {
  tree = insert(tree, s, e);
  tree->red = 0;
}
static int overlap(Interval *t, int s, int e) {
  while (t) {
    visits++;
    if (s < t->end && e > t->start)
      return 1;
    t = t->l && t->l->max > s ? t->l : t->r;
  }
  return 0;
}
// Skip list keyed by (session, origin), deterministic seed for repeatable
// demos.
typedef struct Event {
  int key, count;
  struct Event *next[5];
} Event;
static Event head, events[24];
static Event *seek(int key, Event **path) {
  Event *p = &head;
  for (int l = 4; l >= 0; l--) {
    while (p->next[l] && p->next[l]->key < key)
      p = p->next[l];
    if (path)
      path[l] = p;
  }
  return p->next[0];
}
static void insert_event(int id, int count) {
  int key = (id % 3) * N + id / 3;
  Event *path[5], *v = events + id;
  seek(key, path);
  v->key = key;
  v->count = count;
  unsigned h = (id + 11u) * 2654435761u;
  for (int l = 0; l < 5; l++) {
    v->next[l] = path[l]->next[l];
    path[l]->next[l] = v;
    if (h & 1)
      break;
    h >>= 1;
  }
}
static int event_total(int slot) {
  int total = 0;
  for (Event *p = seek(slot * N, NULL); p && p->key < (slot + 1) * N;
       p = p->next[0])
    total += p->count;
  return total;
}
