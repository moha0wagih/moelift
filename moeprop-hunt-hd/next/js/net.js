// Star-topology networking: one player hosts, everyone else talks to the host.
// Transports: PeerJS (WebRTC, online) and BroadcastChannel (same browser, for testing).
const NS = 'moeprop-hd-v2-'; // v2: ready/loaded handshake, not compatible with older cached pages
// STUN finds a direct path; TURN relays when phones sit behind strict mobile-carrier NAT
const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
] };

export class Net {
  constructor(kind = 'peer') {
    this.kind = kind; this.isHost = false; this.id = null; this.code = null;
    this.onHostMsg = () => {}; this.onMsg = () => {}; this.onLeave = () => {}; this.onError = () => {}; this.onJoin = () => {};
    this.conns = new Map(); this.closed = false;
  }
  static makeCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }

  // ---------- host ----------
  host(code) {
    this.isHost = true; this.code = code;
    if (this.kind === 'solo') { this.id = 'me'; return Promise.resolve(); }
    if (this.kind === 'local') return this._localHost(code);
    if (this.kind === 'mqtt') return this._mqttHost(code);
    return new Promise((res, rej) => {
      const peer = new window.Peer(NS + code, { debug: 0, config: ICE });
      this.peer = peer;
      const t = setTimeout(() => rej(new Error('timeout')), 15000);
      peer.on('open', id => { clearTimeout(t); this.id = id; res(); });
      peer.on('error', e => { clearTimeout(t); if (!this.id) rej(e); else this.onError(e); });
      peer.on('disconnected', () => { if (!this.closed) try { peer.reconnect(); } catch (e) {} });
      peer.on('connection', conn => {
        conn.on('open', () => { this.conns.set(conn.peer, conn); this.onJoin(conn.peer); });
        conn.on('data', d => this.onHostMsg(d, conn.peer));
        conn.on('close', () => { this.conns.delete(conn.peer); this.onLeave(conn.peer); });
        conn.on('error', () => {});
      });
    });
  }
  // ---------- client ----------
  join(code) {
    this.isHost = false; this.code = code;
    if (this.kind === 'local') return this._localJoin(code);
    if (this.kind === 'mqtt') return this._mqttJoin(code);
    return new Promise((res, rej) => {
      const peer = new window.Peer({ debug: 0, config: ICE });
      this.peer = peer;
      const t = setTimeout(() => rej(new Error('notfound')), 15000);
      peer.on('open', id => {
        this.id = id;
        const conn = peer.connect(NS + code, { reliable: true, serialization: 'json' });
        this.hostConn = conn;
        conn.on('open', () => { clearTimeout(t); res(); });
        conn.on('data', d => this.onMsg(d));
        conn.on('close', () => { if (!this.closed) this.onLeave('host'); });
        conn.on('error', () => {});
      });
      peer.on('error', e => { clearTimeout(t); if (e.type === 'peer-unavailable') rej(new Error('notfound')); else if (!this.hostConn || !this.hostConn.open) rej(e); else this.onError(e); });
    });
  }
  sendToHost(m) {
    if (this.isHost) { this.onHostMsg(m, this.id); return; }
    if (this.kind === 'local') return this._lpost({ to: 'host', from: this.id, m });
    if (this.kind === 'mqtt') return this._mpub('h', { from: this.id, m });
    if (this.hostConn && this.hostConn.open) this.hostConn.send(m);
  }
  broadcast(m) { // host only
    this.onMsg(m);
    if (this.kind === 'solo') return;
    if (this.kind === 'local') return this._lpost({ to: '*', from: this.id, m });
    if (this.kind === 'mqtt') return this._mpub('c', { m });
    for (const c of this.conns.values()) if (c.open) c.send(m);
  }
  sendTo(id, m) {
    if (id === this.id) { this.onMsg(m); return; }
    if (this.kind === 'local') return this._lpost({ to: id, from: this.id, m });
    if (this.kind === 'mqtt') return this._mpub('c/' + id, { m });
    const c = this.conns.get(id); if (c && c.open) c.send(m);
  }
  kick(id) { const c = this.conns.get(id); if (c) c.close(); }
  close() {
    this.closed = true;
    try { if (this.kind === 'local' && this.bc) { this._lpost({ to: this.isHost ? '*' : 'host', from: this.id, bye: true }); this.bc.close(); } } catch (e) {}
    try { this.peer && this.peer.destroy(); } catch (e) {}
    try { if (this.mq) { this._mpub(this.isHost ? 'c' : 'h', this.isHost ? { bye: true } : { from: this.id, bye: true }); setTimeout(() => this.mq.end(true), 300); } } catch (e) {}
  }

  // ---------- MQTT relay transport (works on any network: plain secure websockets) ----------
  _mqttConnect(will) {
    const brokers = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081'];
    const base = NS + this.code + '/';
    this.mbase = base;
    const tryOne = i => new Promise((res, rej) => {
      if (i >= brokers.length) return rej(new Error('offline'));
      const c = window.mqtt.connect(brokers[i], { clientId: 'fr_' + Math.random().toString(36).slice(2, 12), clean: true, connectTimeout: 6000, reconnectPeriod: 2000, keepalive: 20,
        will: will ? { topic: base + will.topic, payload: JSON.stringify(will.payload), qos: 0, retain: false } : undefined });
      let done = false;
      const t = setTimeout(() => { if (!done) { done = true; try { c.end(true); } catch (e) {} tryOne(i + 1).then(res, rej); } }, 7000);
      c.on('connect', () => { if (done) return; done = true; clearTimeout(t); res(c); });
      c.on('error', () => {});
    });
    return tryOne(0);
  }
  _mpub(sub, obj) { if (this.mq) this.mq.publish(this.mbase + sub, JSON.stringify(obj), { qos: 0 }); }
  async _mqttHost(code) {
    this.id = 'h' + Math.random().toString(36).slice(2, 8);
    this.mq = await this._mqttConnect({ topic: 'c', payload: { bye: true } });
    this.mq.subscribe(this.mbase + 'h');
    this.mq.on('message', (topic, buf) => {
      let o; try { o = JSON.parse(buf.toString()); } catch (e) { return; }
      if (!o.from || o.from === this.id) return;
      if (o.probe) { this._mpub('c/' + o.from, { pong: true, host: this.id }); return; }
      if (o.bye) { if (this.conns.has(o.from)) { this.conns.delete(o.from); this.onLeave(o.from); } return; }
      if (!this.conns.has(o.from)) { this.conns.set(o.from, true); this.onJoin(o.from); }
      this.conns.set(o.from, performance.now());
      this.onHostMsg(o.m, o.from);
    });
    // drop players that went silent (closed the app without saying bye)
    this.watch = setInterval(() => { const now = performance.now(); for (const [id, t] of this.conns) if (typeof t === 'number' && now - t > 20000) { this.conns.delete(id); this.onLeave(id); } }, 4000);
  }
  async _mqttJoin(code) {
    this.id = 'p' + Math.random().toString(36).slice(2, 8);
    this.mq = await this._mqttConnect({ topic: 'h', payload: { from: this.id, bye: true } });
    return new Promise((res, rej) => {
      let ok = false;
      const t = setTimeout(() => { if (!ok) rej(new Error('notfound')); }, 6000);
      this.mq.subscribe([this.mbase + 'c', this.mbase + 'c/' + this.id], () => {
        this._mpub('h', { from: this.id, probe: true });
        const again = setInterval(() => { if (ok) clearInterval(again); else this._mpub('h', { from: this.id, probe: true }); }, 1500);
      });
      this.mq.on('message', (topic, buf) => {
        let o; try { o = JSON.parse(buf.toString()); } catch (e) { return; }
        if (o.pong) { if (!ok) { ok = true; clearTimeout(t); res(); } return; }
        if (o.bye) { if (!this.closed) this.onLeave('host'); return; }
        if (o.m) this.onMsg(o.m);
      });
    });
  }

  // ---------- BroadcastChannel transport ----------
  _lpost(o) { try { this.bc.postMessage(o); } catch (e) {} }
  _localHost(code) {
    this.id = 'host';
    this.bc = new BroadcastChannel(NS + code);
    this.bc.onmessage = e => {
      const o = e.data;
      if (o.probe) return this._lpost({ to: o.from, from: 'host', pong: true });
      if (o.to !== 'host') return;
      if (o.bye) { this.conns.delete(o.from); this.onLeave(o.from); return; }
      if (!this.conns.has(o.from)) { this.conns.set(o.from, true); this.onJoin(o.from); }
      this.onHostMsg(o.m, o.from);
    };
    return Promise.resolve();
  }
  _localJoin(code) {
    this.id = 'p' + Math.random().toString(36).slice(2, 8);
    this.bc = new BroadcastChannel(NS + code);
    return new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('notfound')), 2500);
      this.bc.onmessage = e => {
        const o = e.data;
        if (o.to !== this.id && o.to !== '*') return;
        if (o.pong) { clearTimeout(t); res(); return; }
        if (o.bye) { this.onLeave('host'); return; }
        if (o.m) this.onMsg(o.m);
      };
      this._lpost({ probe: true, from: this.id });
    });
  }
}
