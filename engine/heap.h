// Intrusive Fibonacci heap. A singleton ring is its own predecessor and
// successor.
typedef struct Node Node;
struct Node {
  Node *prev, *next, *parent, *child;
  int degree, mark, id, key;
};
static Node nodes[V], *root;
static int links, cuts, pops;
static void detach(Node *x) {
  x->prev->next = x->next;
  x->next->prev = x->prev;
  x->next = x->prev = x;
}
static void add(Node **ring, Node *x) {
  Node *r = *ring;
  if (r) {
    x->next = r->next;
    x->prev = r;
    r->next->prev = x;
    r->next = x;
  } else
    x->prev = x->next = x;
  if (!r || x->key < r->key)
    *ring = x;
}
static void cut(Node *x) {
  Node *p = x->parent;
  if (p->child == x)
    p->child = x->next == x ? NULL : x->next;
  detach(x);
  p->degree--;
  x->parent = NULL;
  x->mark = 0;
  add(&root, x);
  cuts++;
  if (p->parent) {
    if (p->mark)
      cut(p);
    else
      p->mark = 1;
  }
}
static void decrease(int id, int cost) {
  Node *x = nodes + id;
  x->key = cost;
  x->id = id;
  if (!x->next)
    add(&root, x);
  else if (x->parent && cost < x->parent->key)
    cut(x);
  else if (cost < root->key)
    root = x;
}
static int extract(void) {
  Node *m = root, *bucket[V] = {0};
  pops++;
  root = m->next == m ? NULL : m->next;
  detach(m);
  while (m->child) {
    Node *x = m->child;
    m->child = x->next == x ? NULL : x->next;
    detach(x);
    x->parent = NULL;
    x->mark = 0;
    add(&root, x);
  }
  while (root) {
    Node *x = root;
    root = x->next == x ? NULL : x->next;
    detach(x);
    while (bucket[x->degree]) {
      Node *y = bucket[x->degree];
      bucket[x->degree] = NULL;
      if (y->key < x->key) {
        Node *t = x;
        x = y;
        y = t;
      }
      y->parent = x;
      add(&x->child, y);
      x->degree++;
      links++;
    }
    bucket[x->degree] = x;
  }
  for (int i = 0; i < V; i++)
    if (bucket[i])
      add(&root, bucket[i]);
  int id = m->id;
  *m = (Node){0}; // Allow reinsertion after extraction.
  return id;
}
