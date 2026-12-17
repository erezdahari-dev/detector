(() => {
  const ME = {id:'u-me', email:'me@test', user_metadata:{full_name:'ארז'}};
  const T = window.__T = {
    groups:[{id:'g1', name:'חברים', owner:'u-me', join_code:'abc123', created_at:'2026-01-01'}],
    group_members:[{group_id:'g1', user_id:'u-me', display_name:'ארז'}, {group_id:'g1', user_id:'u-2', display_name:'דני'}],
    shared:[
      {id:'s-trk', group_id:'g1', owner:'u-2', kind:'track', created_at:new Date().toISOString(), data:{pts:[[32.2879,34.9275],[32.2885,34.9280],[32.2890,34.9290]], sweep:1.2, start:Date.now()-3600000, distance:4200, site:'יער קדימה', by:'דני'}},
      {id:'s-ev-old', group_id:'g1', owner:'u-2', kind:'event', created_at:'2026-12-01', data:{title:'ישנה', when:'2026-01-01T07:00:00Z', site:'x', lat:32, lng:34.9}},
      {id:'s-bad', group_id:'g1', owner:'u-2', kind:'lost', created_at:'2026-12-10', data:{what:'<img src=x onerror="window.__xss=1">', lat:'abc', lng:1}},
      {id:'s-xss', group_id:'g1', owner:'u-2', kind:'lost', created_at:'2026-12-11', data:{what:'<img src=x onerror="window.__xss=2">', when:'<b>x</b>', lat:32.1, lng:34.8, radius:'<img src=x onerror="window.__xss=3">', notes:'<script>window.__xss=4</script>', contact:'<i>050</i>', by:'<u>דני</u>'}},
    ],
    rsvps:[],
 reactions:[], comments:[], items:[], live_locations:[], allowed_users:[], access_requests:[],
  };
  let seq = 1;
  const builder = (table) => {
    let rows = null, op = 'select', payload = null, filters = [], single = false, maybe = false, ret = false, conflict = null, order = null;
    const b = {
      select() { if (op !== 'select') ret = true; return b; },
      insert(p) { op = 'insert'; payload = [].concat(p); return b; },
      upsert(p, o) { op = 'upsert'; payload = [].concat(p); conflict = o?.onConflict; return b; },
      update(p) { op = 'update'; payload = p; return b; },
      delete() { op = 'delete'; return b; },
      eq(k, v) { filters.push(r => r[k] === v); return b; },
      gt(k, v) { filters.push(r => String(r[k]) > String(v)); return b; },
      gte(k, v) { filters.push(r => String(r[k]) >= String(v)); return b; },
      lte(k, v) { filters.push(r => String(r[k]) <= String(v)); return b; },
      neq(k, v) { filters.push(r => r[k] !== v); return b; },
      in(k, v) { filters.push(r => v.includes(r[k])); return b; },
      not(k, o, v) { filters.push(r => o === 'is' && v === null ? r[k] != null : true); return b; },
      order() { return b; }, limit() { return b; }, range() { return b; },
      single() { single = true; return b; }, maybeSingle() { maybe = true; return b; },
      then(res, rej) {
        const tb = T[table] ||= []; let data;
        const match = r => filters.every(f => f(r));
        if (op === 'select') data = tb.filter(match);
        else if (op === 'insert') { data = payload.map(p => ({id:'n' + seq++, owner:ME.id, user_id:ME.id, created_at:new Date().toISOString(), ...p})); tb.push(...data); }
        else if (op === 'upsert') { data = payload.map(p => { const o = {user_id:ME.id, ...p}; const keys = (conflict || 'id').split(','); const i = tb.findIndex(r => keys.every(k => r[k] === o[k])); if (i >= 0) tb[i] = {...tb[i], ...o}; else tb.push(o); return o; }); }
        else if (op === 'update') { data = tb.filter(match); data.forEach(r => Object.assign(r, payload)); }
        else if (op === 'delete') { data = tb.filter(match); T[table] = tb.filter(r => !match(r)); }
        if (single || maybe) data = data[0] || null;
        return Promise.resolve({data, error:null}).then(res, rej);
      },
    };
    return b;
  };
  window.supabase = {createClient:() => ({
    auth:{getSession:async () => ({data:{session:{user:ME}}}), onAuthStateChange() {}, signOut:async () => ({}), signInWithOAuth:async o => { window.__oauth = o; return {data:{url:'https://accounts.example/o'}, error:null}; }, signInWithOtp:async o => { window.__otp = o; return {data:{}, error:null}; }, verifyOtp:async o => { window.__verify = o; return o.token === '123456' ? {data:{}, error:null} : {data:{}, error:{message:'Token has expired or is invalid'}}; }, exchangeCodeForSession:async c => { window.__code = c; return window.__codeErr ? {data:{}, error:{message:'bad code'}} : {data:{}, error:null}; }},
    from:builder,
    rpc:async (n, args) => { (window.__rpc = window.__rpc || []).push([n, args || null]); if (window.__rpcErr && window.__rpcErr[n]) return {data:null, error:{message:window.__rpcErr[n]}}; if (window.__rpcVal && n in window.__rpcVal) return {data:window.__rpcVal[n], error:null}; return {data:n === 'is_allowed' ? (window.__allowed !== false) : n === 'is_admin' ? false : null, error:null}; },
    storage:{from:() => ({upload:async () => ({error:null}), createSignedUrls:async () => ({data:[]}), list:async () => ({data:(window.__files || []).map(n => ({name:n}))}), remove:async (ps) => { (window.__removed = window.__removed || []).push(...ps); window.__files = []; return {error:null}; }})},
    functions:{invoke:async () => ({data:null, error:{message:'x'}})},
  })};
})();
