// 팀온 체험판 가짜 서버 - 실제 서버(server.py)와 같은 모양으로 대답해요.
// 모든 내용은 이 브라우저 안에서만 바뀌고, 새로 열면 처음 상태로 돌아가요.
(() => {
  const now = () => Date.now() / 1000;
  const DAY = 86400;
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const inDays = (n) => ymd(new Date(Date.now() + n * DAY * 1000));
  let seq = 0;
  const nid = () => 'd' + (++seq);

  const ME = 'me', LEAD = 'u1', C = 'u2', D = 'u3';
  const NAMES = { [ME]: '강다영', [LEAD]: '김승혁', [C]: '팀원 C', [D]: '팀원 D' };
  const BOTS = [LEAD, C, D];
  const RULES = [{ delta: 0.2, text: '회의 참석' }, { delta: -0.2, text: '회의 불참' }, { delta: 0.3, text: '맡은 일 완료(팀원 확인)' },
    { delta: -0.2, text: '맡은 일 마감 지남' }, { delta: 0.1, text: '자료 공유(팀원 확인)' }];

  // ---------------------------------------------------------------- 예시 데이터 (3조 이야기)
  const t0 = now();
  const task = (title, assignee, due, status, extra = {}) => ({
    id: nid(), team: '3', title, assignee, due, status, created_by: LEAD, created: t0 - 5 * DAY,
    done_at: status !== 'todo' ? t0 - DAY : null, confirmed_by: status === 'confirmed' ? LEAD : null,
    confirmed_at: status === 'confirmed' ? t0 - DAY : null, source: null, ...extra });
  const st = {
    tasks: [
      task('일정 조율', LEAD, null, 'confirmed', { confirmed_by: C }),
      task('설문 정리', C, null, 'confirmed'),
      task('자료 조사', LEAD, inDays(-3), 'confirmed'),
      task('발표 대본 도입부', null, inDays(5), 'todo'),
      task('발표 슬라이드', D, inDays(3), 'todo'),
      task('설문 그래프 다듬기', C, inDays(2), 'done'),
    ],
    messages: [
      { id: nid(), uid: LEAD, name: NAMES[LEAD], text: '자료 조사 정리해서 올렸어요.', ts: t0 - 2 * DAY },
      { id: nid(), uid: C, name: NAMES[C], text: '설문 결과 그래프 넣었습니다!', ts: t0 - DAY },
    ],
    files: {},
    meetings: [
      { id: nid(), started: t0 - 6 * DAY, attendees: [LEAD, C, D], status: 'approved', approvals: [LEAD, C, D],
        minutes: { summary: '발표 주제를 "팀플 무임승차 문제"로 확정하고 역할을 나눴어요.', decisions: ['발표 주제 확정', '설문은 30명 이상 받기'],
          tasks: [{ title: '자료 조사', assignee: LEAD, due: null }], note: null } },
      { id: nid(), started: t0 - 3 * DAY, attendees: [LEAD, C, D], status: 'approved', approvals: [LEAD, C, D],
        minutes: { summary: '설문 결과를 정리하고 슬라이드 초안 방향을 정했어요. 자료 조사 담당이 불참해 김승혁이 대신 진행하기로 했어요.',
          decisions: ['슬라이드는 문제 → 원인 → 해결 순서', '발표 대본 도입부는 아직 담당 없음'], tasks: [{ title: '발표 슬라이드', assignee: D, due: inDays(3) }], note: null } },
    ],
    tempEvents: [
      { ts: t0 - 6 * DAY, delta: -0.2, text: '회의 불참' },
      { ts: t0 - 3 * DAY, delta: -0.2, text: '회의 불참' },
      { ts: t0 - 2 * DAY, delta: 0.1, text: '자료 공유(팀원 확인)' },
    ],
    lanternPts: 6,
    consent: null,
    meeting: null,
    transcript: [],
    pos: { [ME]: [0, 3, Math.PI], [LEAD]: [-1.6, -2.0, 0.4], [C]: [1.7, -2.0, -0.4], [D]: [2.9, 0.6, -1.6] },
  };

  // ---------------------------------------------------------------- 상태 만들기 (server.py 의 /api/state 와 같은 모양)
  const temp = (until = now()) => Math.round((36.5 + st.tempEvents.filter((e) => e.ts <= until).reduce((a, e) => a + e.delta, 0)) * 10) / 10;
  function state() {
    const tasks = st.tasks.map((t) => ({ ...t, assignee_name: t.assignee ? NAMES[t.assignee] : null, confirmed_by_name: t.confirmed_by ? NAMES[t.confirmed_by] : null }));
    const week = st.tempEvents.filter((e) => e.ts >= now() - 7 * DAY).reduce((a, e) => a + e.delta, 0);
    const alerts = [];
    const today = ymd(new Date());
    for (const t of tasks) {
      if (t.assignee === ME && t.status === 'todo' && t.due) {
        if (t.due < today) alerts.push({ kind: 'overdue', text: `'${t.title}' 마감이 지났어요.` });
        else if (t.due <= inDays(1)) alerts.push({ kind: 'due', text: `'${t.title}' 마감이 곧이에요.` });
      }
    }
    for (const m of st.meetings) {
      if (m.status === 'approved' && !m.attendees.includes(ME)) alerts.push({ kind: 'missed', meeting: m.id, text: `놓친 ${new Date(m.started * 1000).getMonth() + 1}/${new Date(m.started * 1000).getDate()} 회의 요약이 있어요.` });
      if (m.status === 'pending' && m.attendees.includes(ME) && !m.approvals.includes(ME)) alerts.push({ kind: 'approve', meeting: m.id, text: 'AI 회의록을 확인하고 승인해 주세요.' });
    }
    for (const t of tasks) if (t.status === 'done' && t.assignee !== ME) alerts.push({ kind: 'confirm', text: `${t.assignee_name}님이 '${t.title}'을(를) 끝냈어요. 확인해 주세요.` });
    const free = tasks.filter((t) => !t.assignee && t.status === 'todo');
    const mine = tasks.filter((t) => t.assignee === ME && t.status === 'todo');
    if (free.length && (temp() < 36.5 || !mine.length)) alerts.push({ kind: 'recommend', task: free[0].id, text: `작은 일 추천: 아직 담당자가 없는 '${free[0].title}', 1쪽만 먼저 써 볼까요?` });
    const pts = st.lanternPts;
    return {
      me: { id: ME, name: NAMES[ME], team: '3' }, team: { id: '3', name: '3조' },
      members: Object.keys(NAMES).map((id) => ({ id, name: NAMES[id], online: true })),
      tasks,
      messages: st.messages.map((m) => (m.file ? { ...m, file: { ...st.files[m.file], confirmed_by_name: st.files[m.file].confirmed_by ? NAMES[st.files[m.file].confirmed_by] : null } } : m)),
      meetings: [...st.meetings].reverse().map((m) => ({ ...m, attendee_names: m.attendees.map((a) => NAMES[a]), approval_names: m.approvals.map((a) => NAMES[a]) })),
      temp: { value: temp(), last_week: temp(now() - 7 * DAY), week_delta: Math.round(week * 10) / 10,
        events: [...st.tempEvents].reverse().slice(0, 12), rules: RULES },
      lanterns: { points: pts, lit: Math.floor(pts % 10), level: 1 + Math.floor(pts / 10) },
      alerts,
      live: { consent: st.consent && { by: NAMES[st.consent.by], need: st.consent.need, yes: st.consent.yes },
        meeting: st.meeting && { id: st.meeting.id, started: st.meeting.started, attendees: st.meeting.attendees } },
      rooms: [{ id: '1', name: '1조', online: 3 }, { id: '2', name: '2조', online: 5 }, { id: '3', name: '3조', online: 4 }, { id: '4', name: '4조', online: 0 }],
      now: now(),
    };
  }

  // ---------------------------------------------------------------- 가짜 실시간 연결
  let sock = null;
  const emit = (msg) => sock && sock.onmessage && sock.onmessage({ data: JSON.stringify(msg) });
  const refresh = () => emit({ t: 'refresh' });
  const later = (sec, fn) => setTimeout(fn, sec * 1000);
  function say(uid, text) {
    const m = { id: nid(), uid, name: NAMES[uid], text, ts: now() };
    st.messages.push(m);
    if (st.meeting) st.transcript.push({ name: NAMES[uid], text });
    emit({ t: 'chat', msg: m });
  }
  function bump(delta, text) { st.tempEvents.push({ ts: now(), delta, text }); }

  // 팀원들이 가끔 자리를 옮겨요
  function wander() {
    const id = BOTS[Math.floor(Math.random() * BOTS.length)];
    let x, z;
    do { const a = Math.random() * Math.PI * 2, r = 2.4 + Math.random() * 2.2; x = Math.sin(a) * r; z = Math.cos(a) * r * 0.85; }
    while (Math.abs(x) < 1.9 && Math.abs(z) < 1.2);
    st.pos[id] = [x, z, Math.atan2(-x, -z)];
    emit({ t: 'move', uid: id, pos: st.pos[id] });
    later(4 + Math.random() * 5, wander);
  }

  const BOT_REPLIES = ['좋아요! 👍', '확인했어요.', '그렇게 해요.', '오 좋은 생각이에요', '네 알겠습니다!'];
  const MEETING_LINES = [
    [LEAD, '오늘은 발표 순서랑 리허설 날짜를 정해 봐요.'],
    [C, '설문 결과는 제가 2분 안에 설명할게요.'],
    [D, '슬라이드는 목요일까지 초안 올릴게요.'],
    [LEAD, '리허설은 금요일 저녁 9시 어때요?'],
  ];

  function startMeeting() {
    st.consent = null;
    st.meeting = { id: nid(), started: now(), attendees: [ME, ...BOTS], status: 'recording', approvals: [], minutes: null };
    st.meetings.push(st.meeting);
    st.transcript = [];
    emit({ t: 'meeting_started' }); refresh();
    MEETING_LINES.forEach(([uid, text], i) => later(2 + i * 3.5, () => {
      if (!st.meeting) return;
      st.transcript.push({ name: NAMES[uid], text });
      emit({ t: 'speech', uid, text });
    }));
  }
  function endMeeting() {
    const m = st.meeting; if (!m) return;
    st.meeting = null; m.status = 'analyzing';
    emit({ t: 'meeting_ended' }); refresh();
    later(2.5, () => {
      const mine = st.transcript.filter((l) => l.name === NAMES[ME]).map((l) => l.text);
      m.minutes = {
        summary: `발표 순서와 리허설 일정을 정했어요.${mine.length ? ` 강다영 님은 "${mine[0].slice(0, 40)}"라고 의견을 냈어요.` : ''} (체험판에서는 예시 회의록이 만들어져요)`,
        decisions: ['발표 순서: 문제 → 설문 결과 → 해결책', '리허설: 금요일 21시'],
        tasks: [{ title: '발표 대본 마무리', assignee: ME, due: inDays(4) }, { title: '슬라이드 초안', assignee: D, due: inDays(2) }],
        note: null,
      };
      m.status = 'pending'; st.transcript = [];
      refresh();
    });
  }
  function maybeApprove(m) {
    if (m.status === 'pending' && m.attendees.every((a) => m.approvals.includes(a))) {
      m.status = 'approved';
      for (const t of m.minutes.tasks) st.tasks.push(task(t.title, t.assignee, t.due, 'todo', { source: m.id, created: now() }));
      if (m.attendees.includes(ME)) bump(0.2, '회의 참석');
      st.lanternPts += 1;
    }
  }

  function onClient(d) {
    if (d.t === 'move') { st.pos[ME] = [d.x, d.z, d.ry]; return; }
    if (d.t === 'chat') {
      const text = String(d.text || '').slice(0, 500); if (!text) return;
      say(ME, text);
      later(1.5 + Math.random() * 2, () => say(BOTS[Math.floor(Math.random() * 3)], BOT_REPLIES[Math.floor(Math.random() * BOT_REPLIES.length)]));
      return;
    }
    if (d.t === 'speech' && st.meeting) { st.transcript.push({ name: NAMES[ME], text: d.text }); emit({ t: 'speech', uid: ME, text: d.text }); return; }
    if (d.t === 'meeting_propose' && !st.meeting && !st.consent) {
      st.consent = { by: ME, need: [ME, ...BOTS], yes: [ME] };
      emit({ t: 'consent_request', by: NAMES[ME] }); refresh();
      BOTS.forEach((b, i) => later(0.9 * (i + 1), () => {
        if (!st.consent) return;
        st.consent.yes.push(b);
        if (st.consent.yes.length === st.consent.need.length) startMeeting(); else refresh();
      }));
      return;
    }
    if (d.t === 'consent' && !d.agree && st.consent) { st.consent = null; emit({ t: 'consent_cancel', text: '한 명이라도 동의하지 않으면 녹음은 시작되지 않아요' }); refresh(); return; }
    if (d.t === 'meeting_end' && st.meeting) endMeeting();
  }

  // ---------------------------------------------------------------- 가짜 API
  async function api(path, body) {
    if (path === '/api/state') return state();
    let m;
    if (path === '/api/tasks') {
      if (!String(body.title || '').trim()) return { error: '할 일 이름을 입력해 주세요' };
      st.tasks.push(task(body.title.trim().slice(0, 80), body.assignee || null, body.due || null, 'todo', { created_by: ME, created: now() }));
      refresh(); return { ok: true };
    }
    if ((m = path.match(/^\/api\/tasks\/(\w+)\/(\w+)$/))) {
      const t = st.tasks.find((x) => x.id === m[1]), act = m[2];
      if (!t) return { error: '찾을 수 없어요' };
      if (act === 'take' && !t.assignee) {
        t.assignee = ME;
        later(1.2, () => say(LEAD, `고마워요! '${t.title}' 같이 마무리해 봐요.`));
      } else if (act === 'done' && t.assignee === ME && t.status === 'todo') {
        t.status = 'done'; t.done_at = now();
        later(3, () => {  // 팀원이 확인해 줘요 → 기여로 인정
          if (t.status !== 'done') return;
          t.status = 'confirmed'; t.confirmed_by = LEAD; t.confirmed_at = now();
          bump(0.3, `'${t.title}' 완료(팀원 확인)`); st.lanternPts += 1;
          say(LEAD, `'${t.title}' 확인했어요 👍 등불이 하나 켜졌어요!`); refresh();
        });
      } else if (act === 'undo' && t.assignee === ME && t.status === 'done') { t.status = 'todo'; t.done_at = null; }
      else if (act === 'confirm' && t.status === 'done' && t.assignee !== ME) {
        t.status = 'confirmed'; t.confirmed_by = ME; t.confirmed_at = now(); st.lanternPts += 1;
        later(1, () => say(t.assignee, '확인해 줘서 고마워요!'));
      } else if (act === 'delete' && t.status !== 'confirmed' && [t.created_by, t.assignee].includes(ME)) st.tasks.splice(st.tasks.indexOf(t), 1);
      else return { error: '지금은 할 수 없는 동작이에요' };
      refresh(); return { ok: true };
    }
    if ((m = path.match(/^\/api\/files\/(\w+)\/confirm$/))) {
      const f = st.files[m[1]]; if (!f || f.uid === ME || f.confirmed_by) return { error: '확인할 수 없는 자료예요' };
      f.confirmed_by = ME; st.lanternPts += 0.5; refresh(); return { ok: true };
    }
    if ((m = path.match(/^\/api\/meetings\/(\w+)\/(approve|edit)$/))) {
      const mt = st.meetings.find((x) => x.id === m[1]);
      if (!mt || mt.status !== 'pending') return { error: '승인할 수 없는 회의록이에요' };
      if (m[2] === 'edit') {
        mt.minutes.summary = String(body.summary || ''); mt.minutes.decisions = (body.decisions || []).filter((x) => String(x).trim());
        mt.minutes.tasks = (body.tasks || []).filter((x) => String(x.title).trim()).map((x) => ({ title: x.title, assignee: x.assignee || null, due: x.due || null }));
        mt.approvals = [ME];
      } else if (!mt.approvals.includes(ME)) mt.approvals.push(ME);
      BOTS.forEach((b, i) => later(0.8 * (i + 1), () => {  // 팀원들도 차례로 승인
        if (mt.status !== 'pending' || mt.approvals.includes(b)) return;
        mt.approvals.push(b); maybeApprove(mt); refresh();
      }));
      refresh(); return { ok: true };
    }
    if (path === '/api/objection') return String(body.text || '').trim() ? { ok: true } : { error: '내용을 입력해 주세요' };
    return { error: '체험판에서는 지원하지 않는 기능이에요' };
  }

  function upload(file) {
    if (file.size > 20 * 1024 * 1024) return { error: '20MB보다 큰 파일은 올릴 수 없어요' };
    const id = nid();
    st.files[id] = { id, name: file.name, size: file.size, uid: ME, url: URL.createObjectURL(file), confirmed_by: null };
    const msg = { id: nid(), uid: ME, name: NAMES[ME], text: '자료를 올렸어요', file: id, ts: now() };
    st.messages.push(msg); refresh();
    later(2.5, () => {
      st.files[id].confirmed_by = C; bump(0.1, `자료 '${file.name}' 공유(팀원 확인)`); st.lanternPts += 0.5;
      say(C, '자료 확인했어요! 고마워요'); refresh();
    });
    return { ok: true };
  }

  window.TEAMON_DEMO = {
    api,
    upload,
    socket() {
      sock = { readyState: 1, onmessage: null, onclose: null, send: (s) => onClient(JSON.parse(s)) };
      setTimeout(() => {
        emit({ t: 'hello', pos: st.pos });
        later(3, wander);
        later(4, () => say(LEAD, '다영님 왔네요! 발표 대본 도입부 담당이 아직 비어 있어요 🙂'));
      }, 0);
      return sock;
    },
  };
})();
