import { useEffect, useRef, useState } from 'react'
import './App.css'

const SAVE_KEY = 'cookie-cosmos-v1'
const OFFLINE_CAP_SEC = 8 * 3600 // максимум 8 часов оффлайн-дохода
const OFFLINE_RATE = 0.5 // оффлайн приносит 50% дохода
const BOOST_MULT = 7
const BOOST_SEC = 20

const UPGRADES = [
  { id: 'tap', icon: '👆', name: 'Звёздный палец', desc: '+1 пыли за клик', base: 20, click: 1 },
  { id: 'drone', icon: '🛸', name: 'Дрон-сборщик', desc: '+1 пыли / сек', base: 50, cps: 1 },
  { id: 'rover', icon: '🚀', name: 'Ракета-добытчик', desc: '+6 пыли / сек', base: 300, cps: 6 },
  { id: 'station', icon: '🛰️', name: 'Орбитальная станция', desc: '+35 пыли / сек', base: 2000, cps: 35 },
  { id: 'portal', icon: '🌀', name: 'Портал в галактику', desc: '+220 пыли / сек', base: 15000, cps: 220 },
  { id: 'quasar', icon: '💫', name: 'Квазар', desc: '+1500 пыли / сек', base: 120000, cps: 1500 },
]

// Разовые улучшения-множители
const PERKS = [
  { id: 'gloves', icon: '🧤', name: 'Космо-перчатки', desc: 'Клик ×2', price: 1000, click: 2 },
  { id: 'reactor', icon: '⚛️', name: 'Реактор', desc: 'Доход в сек ×2', price: 10000, cps: 2 },
  { id: 'lens', icon: '🔭', name: 'Гравилинза', desc: 'Всё ×1.5', price: 100000, click: 1.5, cps: 1.5 },
]

const ACHIEVEMENTS = [
  { id: 'a1', icon: '✨', name: 'Первый шаг', desc: 'Сделать 1 клик', test: (g) => g.clicks >= 1 },
  { id: 'a2', icon: '🖱️', name: 'Кликер', desc: '100 кликов', test: (g) => g.clicks >= 100 },
  { id: 'a3', icon: '🔥', name: 'Мастер кликов', desc: '1000 кликов', test: (g) => g.clicks >= 1000 },
  { id: 'a4', icon: '🌟', name: 'Тысячник', desc: 'Собрать 1 тыс. пыли', test: (g) => g.total >= 1e3 },
  { id: 'a5', icon: '🌌', name: 'Сто тысяч', desc: 'Собрать 100 тыс. пыли', test: (g) => g.total >= 1e5 },
  { id: 'a6', icon: '🪐', name: 'Миллионер', desc: 'Собрать 1 млн пыли', test: (g) => g.total >= 1e6 },
  { id: 'a7', icon: '☄️', name: 'Охотник за кометами', desc: 'Поймать 3 кометы', test: (g) => g.comets >= 3 },
  { id: 'a8', icon: '🏭', name: 'Промышленник', desc: 'Купить 10 одинаковых улучшений', test: (g) => UPGRADES.some((u) => (g.owned[u.id] || 0) >= 10) },
  { id: 'a9', icon: '🧠', name: 'Всё и сразу', desc: 'Купить все 6 видов улучшений', test: (g) => UPGRADES.every((u) => (g.owned[u.id] || 0) >= 1) },
  { id: 'a10', icon: '👑', name: 'Властелин', desc: 'Купить все множители', test: (g) => PERKS.every((p) => g.perks[p.id]) },
]

const DEFAULT = { dust: 0, total: 0, clicks: 0, comets: 0, owned: {}, perks: {}, boostUntil: 0, lastSeen: 0 }

const fmt = (n) =>
  new Intl.NumberFormat('ru', { notation: 'compact', maximumFractionDigits: 1 }).format(Math.floor(n))
const fmtRate = (n) =>
  n < 1000 ? String(Math.round(n * 10) / 10).replace('.', ',') : fmt(n)

const cost = (u, owned) => Math.ceil(u.base * Math.pow(1.15, owned))

const achCount = (g) => ACHIEVEMENTS.filter((a) => a.test(g)).length

function stats(g, boostOn) {
  const sum = (key) => UPGRADES.reduce((a, u) => a + (u[key] || 0) * (g.owned[u.id] || 0), 0)
  const perkMult = (key) => PERKS.reduce((a, p) => a * (g.perks[p.id] && p[key] ? p[key] : 1), 1)
  const common = (1 + 0.05 * achCount(g)) * (boostOn ? BOOST_MULT : 1)
  return {
    perClick: (1 + sum('click')) * perkMult('click') * common,
    perSec: sum('cps') * perkMult('cps') * common,
    achBonus: Math.round(achCount(g) * 5),
  }
}

// Читаем сохранение + считаем оффлайн-доход (вне компонента, чтобы не было побочных эффектов в рендере)
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s && typeof s.dust === 'number') {
        const game = { ...DEFAULT, ...s, owned: s.owned || {}, perks: s.perks || {} }
        let offline = 0
        if (game.lastSeen) {
          const sec = Math.min((Date.now() - game.lastSeen) / 1000, OFFLINE_CAP_SEC)
          offline = stats(game, false).perSec * sec * OFFLINE_RATE
          if (sec < 60) offline = 0
        }
        if (offline > 0) {
          game.dust += offline
          game.total += offline
        }
        return { game, offline }
      }
    }
  } catch {
    /* ignore */
  }
  return { game: { ...DEFAULT }, offline: 0 }
}

function writeSave(g) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...g, lastSeen: Date.now() }))
  } catch {
    /* ignore */
  }
}

export default function App() {
  const [boot] = useState(loadSave)
  const [game, setGame] = useState(boot.game)
  const [offline, setOffline] = useState(boot.offline)
  const [floats, setFloats] = useState([])
  const [toasts, setToasts] = useState([])
  const [comet, setComet] = useState(null)
  const [now, setNow] = useState(0)
  const idRef = useRef(0)
  const gameRef = useRef(game)

  const boostOn = now < game.boostUntil
  const { perClick, perSec, achBonus } = stats(game, boostOn)
  const boostLeft = Math.max(0, Math.ceil((game.boostUntil - now) / 1000))

  useEffect(() => {
    gameRef.current = game
  }, [game])

  const toast = (text) => {
    const id = idRef.current++
    setToasts((t) => [...t, { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }

  // Главный цикл: доход, часы, достижения (один раз, без пересоздания)
  useEffect(() => {
    const seen = new Set(ACHIEVEMENTS.filter((a) => a.test(gameRef.current)).map((a) => a.id))
    const tick = setInterval(() => {
      const t = Date.now()
      setNow(t)
      setGame((g) => {
        const gain = stats(g, t < g.boostUntil).perSec / 10
        return gain > 0 ? { ...g, dust: g.dust + gain, total: g.total + gain } : g
      })
      for (const a of ACHIEVEMENTS) {
        if (!seen.has(a.id) && a.test(gameRef.current)) {
          seen.add(a.id)
          toast(`${a.icon} Достижение: ${a.name}`)
        }
      }
    }, 100)
    return () => clearInterval(tick)
  }, [])

  // Автосохранение: каждые 2 сек + при закрытии/сворачивании вкладки
  useEffect(() => {
    const save = () => writeSave(gameRef.current)
    const t = setInterval(save, 2000)
    const onHide = () => document.visibilityState === 'hidden' && save()
    window.addEventListener('beforeunload', save)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(t)
      window.removeEventListener('beforeunload', save)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [])

  // Золотые кометы: появляются случайно, живут 9 секунд
  useEffect(() => {
    let spawnT, hideT
    const schedule = () => {
      spawnT = setTimeout(() => {
        setComet({ id: idRef.current++, x: 8 + Math.random() * 80, y: 12 + Math.random() * 70 })
        hideT = setTimeout(() => {
          setComet(null)
          schedule()
        }, 9000)
      }, 20000 + Math.random() * 30000)
    }
    schedule()
    return () => {
      clearTimeout(spawnT)
      clearTimeout(hideT)
    }
  }, [])

  const catchComet = () => {
    setComet(null)
    const g = gameRef.current
    const s = stats(g, Date.now() < g.boostUntil)
    if (Math.random() < 0.5) {
      const reward = Math.max(s.perSec * 90, s.perClick * 50, 50)
      setGame((x) => ({ ...x, dust: x.dust + reward, total: x.total + reward, comets: x.comets + 1 }))
      toast(`☄️ Комета! +${fmt(reward)} пыли`)
    } else {
      setGame((x) => ({ ...x, comets: x.comets + 1, boostUntil: Date.now() + BOOST_SEC * 1000 }))
      toast(`⚡ Звёздный шторм: ×${BOOST_MULT} на ${BOOST_SEC} сек!`)
    }
  }

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const id = idRef.current++
    const x = e.clientX ? e.clientX - rect.left : rect.width / 2
    const y = e.clientY ? e.clientY - rect.top : rect.height / 2
    setFloats((f) => [...f, { id, x, y }])
    setTimeout(() => setFloats((f) => f.filter((p) => p.id !== id)), 900)
    setGame((g) => {
      const gain = stats(g, Date.now() < g.boostUntil).perClick
      return { ...g, dust: g.dust + gain, total: g.total + gain, clicks: g.clicks + 1 }
    })
  }

  const buy = (u) => {
    setGame((g) => {
      const owned = g.owned[u.id] || 0
      const c = cost(u, owned)
      if (g.dust < c) return g
      return { ...g, dust: g.dust - c, owned: { ...g.owned, [u.id]: owned + 1 } }
    })
  }

  const buyPerk = (p) => {
    setGame((g) => {
      if (g.perks[p.id] || g.dust < p.price) return g
      return { ...g, dust: g.dust - p.price, perks: { ...g.perks, [p.id]: true } }
    })
  }

  const reset = () => {
    if (confirm('Начать заново? Весь прогресс будет потерян.')) {
      const fresh = { ...DEFAULT }
      gameRef.current = fresh
      writeSave(fresh)
      setGame(fresh)
    }
  }

  return (
    <div className="app">
      <div className="stars" aria-hidden="true" />
      <header>
        <h1>Cookie <span>Cosmos</span></h1>
        <p>Собирай звёздную пыль и покоряй галактику</p>
      </header>

      {offline > 0 && (
        <div className="banner">
          🌙 Пока вас не было, добыто <b>{fmt(offline)}</b> пыли
          <button onClick={() => setOffline(0)} aria-label="Закрыть">✕</button>
        </div>
      )}

      <main>
        <section className={`play ${boostOn ? 'boosted' : ''}`}>
          <div className="counter">
            <strong>{fmt(game.dust)}</strong>
            <span>звёздной пыли</span>
            <small>{fmtRate(perSec)} / сек · {fmtRate(perClick)} за клик</small>
            {boostOn && <div className="boost">⚡ Звёздный шторм ×{BOOST_MULT} · {boostLeft} с</div>}
          </div>

          <button className="planet-wrap" onClick={handleClick} aria-label="Собрать звёздную пыль">
            <div className="planet">
              <i className="crater c1" /><i className="crater c2" /><i className="crater c3" />
            </div>
            <div className="ring" />
            {floats.map((p) => (
              <span key={p.id} className="float" style={{ left: p.x, top: p.y }}>+{fmtRate(perClick)}</span>
            ))}
          </button>

          <div className="mini-stats">
            <div><b>{fmt(game.total)}</b><span>всего собрано</span></div>
            <div><b>{fmt(game.clicks)}</b><span>кликов</span></div>
            <div><b>{game.comets}</b><span>комет</span></div>
          </div>

          {comet && (
            <button
              key={comet.id}
              className="comet"
              style={{ left: `${comet.x}%`, top: `${comet.y}%` }}
              onClick={catchComet}
              aria-label="Поймать комету"
            >
              ☄️
            </button>
          )}
        </section>

        <aside className="shop">
          <h2>Улучшения</h2>
          {UPGRADES.map((u) => {
            const owned = game.owned[u.id] || 0
            const c = cost(u, owned)
            const can = game.dust >= c
            return (
              <button key={u.id} className={`item ${can ? 'can' : ''}`} disabled={!can} onClick={() => buy(u)}>
                <span className="ico">{u.icon}</span>
                <span className="info">
                  <b>{u.name}</b>
                  <small>{u.desc}</small>
                  <em>✦ {fmt(c)}</em>
                </span>
                <span className="own">{owned}</span>
              </button>
            )
          })}

          <h2>Множители</h2>
          {PERKS.map((p) => {
            const bought = game.perks[p.id]
            const can = !bought && game.dust >= p.price
            return (
              <button key={p.id} className={`item ${can ? 'can' : ''} ${bought ? 'done' : ''}`} disabled={!can} onClick={() => buyPerk(p)}>
                <span className="ico">{p.icon}</span>
                <span className="info">
                  <b>{p.name}</b>
                  <small>{p.desc}</small>
                  <em>{bought ? '✓ Куплено' : `✦ ${fmt(p.price)}`}</em>
                </span>
              </button>
            )
          })}
          <button className="reset" onClick={reset}>Сбросить прогресс</button>
        </aside>
      </main>

      <section className="ach">
        <h2>Достижения <small>бонус к доходу: +{achBonus}%</small></h2>
        <div className="ach-grid">
          {ACHIEVEMENTS.map((a) => {
            const ok = a.test(game)
            return (
              <div key={a.id} className={`ach-item ${ok ? 'ok' : ''}`} title={a.desc}>
                <span>{ok ? a.icon : '🔒'}</span>
                <b>{a.name}</b>
                <small>{a.desc}</small>
              </div>
            )
          })}
        </div>
      </section>

      <div className="toasts">
        {toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}
      </div>
    </div>
  )
}
