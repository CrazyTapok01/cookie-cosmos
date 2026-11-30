import { useEffect, useRef, useState } from 'react'
import './App.css'

const SAVE_KEY = 'cookie-cosmos-v1'

const UPGRADES = [
  { id: 'tap', icon: '👆', name: 'Звёздный палец', desc: '+1 пыли за клик', base: 20, click: 1 },
  { id: 'drone', icon: '🛸', name: 'Дрон-сборщик', desc: '+1 пыли / сек', base: 50, cps: 1 },
  { id: 'rover', icon: '🚀', name: 'Ракета-добытчик', desc: '+6 пыли / сек', base: 300, cps: 6 },
  { id: 'station', icon: '🛰️', name: 'Орбитальная станция', desc: '+35 пыли / сек', base: 2000, cps: 35 },
  { id: 'portal', icon: '🌀', name: 'Портал в галактику', desc: '+220 пыли / сек', base: 15000, cps: 220 },
]

const fmt = (n) =>
  new Intl.NumberFormat('ru', { notation: 'compact', maximumFractionDigits: 1 }).format(Math.floor(n))

const cost = (u, owned) => Math.ceil(u.base * Math.pow(1.15, owned))

function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY))
    if (s && typeof s.dust === 'number') return s
  } catch {
    /* ignore */
  }
  return { dust: 0, total: 0, clicks: 0, owned: {} }
}

const stats = (owned) => ({
  perClick: 1 + UPGRADES.reduce((a, u) => a + (u.click || 0) * (owned[u.id] || 0), 0),
  perSec: UPGRADES.reduce((a, u) => a + (u.cps || 0) * (owned[u.id] || 0), 0),
})

export default function App() {
  const [game, setGame] = useState(loadSave)
  const [floats, setFloats] = useState([])
  const idRef = useRef(0)
  const { perClick, perSec } = stats(game.owned)

  // Пассивный доход
  useEffect(() => {
    if (!perSec) return
    const t = setInterval(() => {
      setGame((g) => ({ ...g, dust: g.dust + perSec / 10, total: g.total + perSec / 10 }))
    }, 100)
    return () => clearInterval(t)
  }, [perSec])

  // Автосохранение
  useEffect(() => {
    const t = setInterval(() => {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)) } catch { /* ignore */ }
    }, 1000)
    return () => clearInterval(t)
  }, [game])

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const id = idRef.current++
    const x = e.clientX ? e.clientX - rect.left : rect.width / 2
    const y = e.clientY ? e.clientY - rect.top : rect.height / 2
    setFloats((f) => [...f, { id, x, y }])
    setTimeout(() => setFloats((f) => f.filter((p) => p.id !== id)), 900)
    setGame((g) => ({ ...g, dust: g.dust + perClick, total: g.total + perClick, clicks: g.clicks + 1 }))
  }

  const buy = (u) => {
    setGame((g) => {
      const owned = g.owned[u.id] || 0
      const c = cost(u, owned)
      if (g.dust < c) return g
      return { ...g, dust: g.dust - c, owned: { ...g.owned, [u.id]: owned + 1 } }
    })
  }

  const reset = () => {
    if (confirm('Начать заново? Весь прогресс будет потерян.')) {
      localStorage.removeItem(SAVE_KEY)
      setGame({ dust: 0, total: 0, clicks: 0, owned: {} })
    }
  }

  return (
    <div className="app">
      <div className="stars" aria-hidden="true" />
      <header>
        <h1>Cookie <span>Cosmos</span></h1>
        <p>Собирай звёздную пыль и покоряй галактику</p>
      </header>

      <main>
        <section className="play">
          <div className="counter">
            <strong>{fmt(game.dust)}</strong>
            <span>звёздной пыли</span>
            <small>{fmt(perSec)} / сек · {fmt(perClick)} за клик</small>
          </div>

          <button className="planet-wrap" onClick={handleClick} aria-label="Собрать звёздную пыль">
            <div className="planet">
              <i className="crater c1" /><i className="crater c2" /><i className="crater c3" />
            </div>
            <div className="ring" />
            {floats.map((p) => (
              <span key={p.id} className="float" style={{ left: p.x, top: p.y }}>+{fmt(perClick)}</span>
            ))}
          </button>

          <div className="mini-stats">
            <div><b>{fmt(game.total)}</b><span>всего собрано</span></div>
            <div><b>{fmt(game.clicks)}</b><span>кликов</span></div>
          </div>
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
          <button className="reset" onClick={reset}>Сбросить прогресс</button>
        </aside>
      </main>
    </div>
  )
}
