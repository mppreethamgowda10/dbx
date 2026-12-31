// Isolated demonstrations call the very same data structure operations as the
// examination solver. Each request starts with a fresh native process.
static void demo_heap_state(const char *label, int first) {
  printf("%s{\"label\":\"%s\",\"stats\":\"Links %d | Cuts %d | Extracts %d\",\"rows\":[", first?"":",",label,links,cuts,pops);
  int sep=0;
  for(int i=0;i<V;i++) if(nodes[i].next) {
    Node *x=&nodes[i];
    printf("%s[%d,%d,%d,%d,%d,%d]",sep++?",":"",i,x->key,x->parent?x->parent->id:-1,x->degree,x->mark,x==root);
  }
  printf("]}");
}
static void demo_interval_state(const char *label,int first,int s,int e) {
  int previous=visits, hit=overlap(tree,s,e);
  printf("%s{\"label\":\"%s\",\"stats\":\"Query [%d,%d): %s | Visits %d | Rotations %d\",\"rows\":[",first?"":",",label,s,e,hit?"blocked":"open",visits-previous,rotations);
  for(int i=0;i<cnt;i++){
    Interval *x=&pool[i];int parent=-1;
    for(int j=0;j<cnt;j++) if(pool[j].l==x||pool[j].r==x)parent=j;
    printf("%s[%d,%d,%d,%d,%d,%d]",i?",":"",i,x->start,x->end,x->max,x->red,parent);
  }
  printf("]}");
}
static void demo_segment_nodes(int id,int lo,int hi,int *sep){
  if(!id)return;
  printf("%s[%d,%d,%d,%d,%d,%d]",(*sep)++?",":"",id,lo+1,hi,seg[id].sum,seg[id].left,seg[id].right);
  if(hi-lo>1){int mid=(lo+hi)/2;demo_segment_nodes(seg[id].left,lo,mid,sep);demo_segment_nodes(seg[id].right,mid,hi,sep);}
}
static void demo_segment_state(const char *label,int first,int before,int current){
  printf("%s{\"label\":\"%s\",\"stats\":\"Original root %d: sum %d | Current root %d: sum %d | Allocated nodes %d\",\"rows\":[",first?"":",",label,before,seg[before].sum,current,seg[current].sum,nseg);
  int sep=0;demo_segment_nodes(current,0,N,&sep);printf("]}");
}
static void demo_skip_state(const char *label,int first,int slot){
  printf("%s{\"label\":\"%s\",\"stats\":\"Session %d total demand %d\",\"rows\":[",first?"":",",label,slot+1,event_total(slot));
  int sep=0;
  for(int l=4;l>=0;l--)for(Event *p=head.next[l];p;p=p->next[l])
    printf("%s[%d,%d,%d,%d]",sep++?",":"",l,p->key,p->count,p->next[l]?p->next[l]->key:-1);
  printf("]}");
}
static int demonstration(void){
  int mode=readnum(3),a=readnum(500),b=readnum(500);
  if(mode==1 && (a>=24||b<=a||b>24))return 2;
  if(mode==2 && a>=N)return 2;
  if(mode==3 && a>=3)return 2;
  printf("{\"steps\":[");
  if(mode==0){
    int keys[]={24,17,30,12,8,19,26,14,22};
    char label[80];
    for(int i=0;i<9;i++){decrease(i,keys[i]);snprintf(label,sizeof label,"Insert vertex %d with key %d",i,keys[i]);demo_heap_state(label,!i);}
    int v=extract();snprintf(label,sizeof label,"Extract minimum vertex %d; consolidate equal degrees",v);demo_heap_state(label,0);
    // Find a non-root parent with two children so that two decreases cause a
    // mark followed by a cascading cut. Use real heap state, not scripted links.
    int children[2]={-1,-1};
    for(int j=0;j<V;j++)if(nodes[j].parent&&nodes[j].degree>=2){Node *p=nodes[j].child;children[0]=p->id;children[1]=p->next->id;break;}
    if(children[0]<0){for(int j=0;j<V;j++)if(nodes[j].parent){children[0]=j;break;}}
    for(int k=0;k<2;k++)if(children[k]>=0){
      decrease(children[k],-1-k);snprintf(label,sizeof label,"Decrease vertex %d to %d; inspect marks and cuts",children[k],-1-k);demo_heap_state(label,0);
    }
    v=extract();snprintf(label,sizeof label,"Extract new minimum vertex %d",v);demo_heap_state(label,0);
  }else if(mode==1){
    const int starts[]={2,5,8,11,14,17};
    char label[60];
    for(int i=0;i<6;i++){reserve(starts[i],starts[i]+1);snprintf(label,sizeof label,"Insert closure [%d,%d)",starts[i],starts[i]+1);demo_interval_state(label,!i,a,b);}
  }else if(mode==2){
    int before=0;for(int i=0;i<N;i++) before=update(before,0,N,i,10+i);
    demo_segment_state("Original capacity version",1,before,before);
    int after=update(before,0,N,a,b);
    demo_segment_state("Update one room; copy only its path",0,before,after);
    demo_segment_state("Read the original version again",0,before,before);
  }else{
    char label[60];
    for(int i=0;i<24;i++){insert_event(i,30+i);snprintf(label,sizeof label,"Insert room %d, session %d",i/3+1,i%3+1);demo_skip_state(label,!i,a);}
  }
  printf("]}\n");return 0;
}
