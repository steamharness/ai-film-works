import { validId } from './model.js';

// One instance per native conversation. Only film IDs and card identities are
// retained for the life of this board, never media bytes or copies of messages.
export class PreviewList {
  cards=new Map();
  manual=new Set();
  dismissed=new Set();
  seen=new Set();
  active='';

  sync(events) {
    const next=new Map();
    let latest='';
    for(const {id,event} of events) {
      if(!validId(id))continue;
      next.delete(id);
      next.set(id,event);
      if(!this.seen.has(event)){
        this.seen.add(event);
        this.dismissed.delete(id);
        latest=id;
      }
    }
    // Loading an earlier page of history must not take over the playhead.
    const newest=[...next.keys()].at(-1);
    const focus=latest&&latest===newest;
    this.cards=next;
    if(focus)this.active=latest;
    this.reconcile();
    return focus?latest:'';
  }

  ids() {
    const refs=[...this.cards.keys()].reverse().filter(id=>!this.dismissed.has(id));
    return [...new Set([...refs,...this.manual])];
  }

  reconcile(){
    const order=this.ids();
    if(!order.includes(this.active))this.active=order[0]||'';
  }

  include(ids) {
    const valid=ids.filter(validId);
    for(const id of valid){
      this.dismissed.delete(id);
      if(!this.cards.has(id))this.manual.add(id);
    }
    if(valid.length)this.active=valid[0];
  }

  remove(ids) {
    for(const id of ids){
      this.manual.delete(id);
      if(this.cards.has(id))this.dismissed.add(id);
    }
    this.reconcile();
  }

  // Apply only the changes the user made in the picker. A new video can arrive
  // from the director while the dialog is open.
  apply(before,chosen) {
    this.remove([...before].filter(id=>!chosen.has(id)));
    this.include([...chosen].filter(id=>!before.has(id)));
  }

  select(id) {
    if(this.ids().includes(id))this.active=id;
  }
}
