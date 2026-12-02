  // ---------- game record ----------
  // Through the page's own database, every game played here is recorded so that the computer courts can be improved:
  // the settings and seed, what the player did each turn, how the realm stood after it, and how the game ended.
  // No names. Each player writes only their own games (games/<their id>/g/<game>); the owner reads them all.
  // Menu > Share my games turns it off for this browser.
  var REC = (function () {
    var ready = null, sid = Math.random().toString(36).slice(2, 8), q = Promise.resolve(), acts = [], open = null, chunks = {}, meta = null, noted = 0;
    var LOGGED = ['improve', 'recruit', 'upgradeTech', 'playCard', 'pickCard', 'discardCard', 'skipOffer', 'makePeace', 'formAlliance', 'breakAlliance',
      'declareWar', 'chooseSide', 'decide', 'claimVictory', 'addMarch', 'addOrder', 'removeOrder'];
    function on() { try { return localStorage.getItem('edf-record') !== '0'; } catch (e) { return true; } }
    function mine(G) { return !!(G && G === S.G && G.player && on()); }
    function copy(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return null; } }
    // The database and this player's id, or null where the page cannot keep a record (signed out, a saved copy).
    function connect() {
      if (ready) return ready;
      ready = new Promise(function (res) {
        var C = window.claude;
        if (!C || typeof C.use !== 'function') { res(null); return; }
        Promise.all([C.use('db'), C.use('user')]).then(function (x) {
          var db = x[0], user = x[1];
          if (!db || !user) { res(null); return; }
          user.id().then(function (id) { res(id ? { db: db, id: String(id) } : null); }, function () { res(null); });
        }, function () { res(null); });
      });
      return ready;
    }
    // One write at a time, in order; a write that fails is dropped, never retried in a loop.
    function write(path, body) {
      q = q.then(function () { return connect(); }).then(function (c) {
        if (!c) return;
        return c.db.doc('games/' + c.id + '/g/' + path).set(body).catch(function (e) { if (e && e.code === 'unavailable') return new Promise(function (r) { setTimeout(r, 1500 + Math.random() * 1500); }).then(function () { return c.db.doc('games/' + c.id + '/g/' + path).set(body); }).catch(function () {}); });
      }).catch(function () {});
    }
    function state(G) {
      var me = G.player, F = G.factions[me], men = 0;
      E.owned(G, me).forEach(function (p) { men += p.men; });
      var dom = E.dominance(G, me);
      return { t: G.turn, inc: Math.round(E.income(G, me) * 10) / 10, share: Math.round(dom.share * 1000) / 1000, ratio: Math.round(dom.ratio * 100) / 100,
        provs: E.size(G, me), men: men, gold: Math.round(F.gold), tech: F.tech, alive: F.alive,
        held: (F.held || []).map(function (c) { return c.type + ':' + E.cardLv(c); }), cards: F.cards || 0,
        wars: E.enemies(G, me), allies: E.allies(G, me), heg: G.hegemon || null, alarm: Math.round((G.alarm || 0) * 100) / 100,
        provinces: E.owned(G, me).map(function (p) { return p.id + ':' + p.level + ':' + p.men; }) };
    }
    function summary(G, extra) {
      if (!meta || meta.id !== G.recId) {
        meta = { id: G.recId, v: VERSION, seed: G.seed, faction: G.player, difficulty: G.difficulty, style: G.style, startTurn: G.turn, startedAt: Date.now(), session: sid,
          courts: G.order.filter(function (f) { return f !== G.player; }).map(function (f) { return f + ':' + (G.factions[f].style || '-'); }) };
      }
      var body = copy(meta); body.updatedAt = Date.now(); body.now = state(G);
      if (extra) for (var k in extra) body[k] = extra[k];
      write(G.recId, body);
    }
    // A new game, or a saved one picked up again: give it an id (kept in the save) and note how it starts.
    function start(G) {
      if (!mine(G)) return;
      connect();
      if (!G.recId) G.recId = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      meta = null; acts = []; open = null; chunks = {};
      summary(G, { resumed: G.turn > 0 });
    }
    function finish(G) {
      var t = open; open = null;
      t.late = acts; acts = [];
      t.after = state(G);
      t.reports = (G.reports || []).filter(function (r) { return (r.armies || []).some(function (a) { return a.f === G.player; }) || (r.before && r.before.owner === G.player); })
        .map(function (r) { var a = (r.armies || []).filter(function (x) { return x.f === G.player; })[0]; return { type: r.type, where: r.where, winner: r.winner || (r.after && r.after.owner) || null, from: r.before ? r.before.owner : null, men: a ? a.men : null, chance: a && a.chance != null ? Math.round(a.chance * 100) / 100 : null, lead: !!(a && a.u && a.u.lead) }; });
      var k = Math.floor(t.t / 10) + '-' + sid;
      (chunks[k] = chunks[k] || []).push(t);
      write(G.recId + '/t/' + k, { turns: copy(chunks[k]) });
      if (++noted % 5 === 0) summary(G);
    }
    LOGGED.forEach(function (k) {
      var f = E[k];
      if (typeof f !== 'function') return;
      E[k] = function () {
        var G = arguments[0], r = f.apply(E, arguments);
        if (mine(G) && r !== false) { var a = copy(Array.prototype.slice.call(arguments, 1)); if (a) acts.push([k].concat(a)); }
        if (k === 'decide' && open && mine(G) && !G.pending) finish(G);
        return r;
      };
    });
    var end0 = E.endTurn;
    E.endTurn = function (G) {
      var rec = mine(G) && !G.pending && !G.offer;
      if (rec) {
        if (!G.recId) start(G);
        open = { t: G.turn, acts: acts, orders: copy(E.ordersOf(G, G.player)), marches: copy(E.marchesOf(G, G.player)) };
        acts = [];
      }
      var r = end0.apply(E, arguments);
      if (open && mine(G) && !G.pending) finish(G);
      return r;
    };
    function end(G, r) { if (mine(G) && G.recId) summary(G, { result: r }); }
    return { start: start, end: end, connect: connect };
  })();

