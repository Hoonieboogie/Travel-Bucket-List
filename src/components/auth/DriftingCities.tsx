'use client'

import { useEffect, useState } from 'react'

const CITIES = [
  { name: '東京',      fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif" },
  { name: '서울',      fontFamily: "'Nanum Myeongjo', 'Malgun Gothic', serif" },
  { name: 'Paris',     fontFamily: "Georgia, 'Times New Roman', serif" },
  { name: 'Roma',      fontFamily: "'Palatino Linotype', Palatino, serif" },
  { name: 'Москва',    fontFamily: "Georgia, serif" },
  { name: '北京',      fontFamily: "'Songti SC', 'SimSun', serif" },
  { name: 'القاهرة',  fontFamily: "'Traditional Arabic', 'Scheherazade New', serif" },
  { name: 'กรุงเทพ',  fontFamily: "'Sarabun', serif" },
  { name: 'मुंबई',    fontFamily: "'Noto Serif Devanagari', serif" },
  { name: 'Αθήνα',    fontFamily: "Georgia, serif" },
  { name: 'Lisboa',    fontFamily: "'Book Antiqua', Garamond, serif" },
  { name: 'Wien',      fontFamily: "'Palatino Linotype', 'Book Antiqua', serif" },
  { name: 'دبي',       fontFamily: "'Traditional Arabic', serif" },
  { name: '京都',      fontFamily: "'Hiragino Mincho ProN', serif" },
  { name: '부산',      fontFamily: "'Nanum Myeongjo', serif" },
  { name: 'Barcelona', fontFamily: "'Baskerville', 'Baskerville Old Face', Georgia, serif" },
  { name: 'Praha',     fontFamily: "Garamond, 'Adobe Garamond Pro', serif" },
  { name: 'Amsterdam', fontFamily: "'Palatino Linotype', Palatino, serif" },
  { name: 'İstanbul',  fontFamily: "Garamond, Georgia, serif" },
  { name: 'New York',  fontFamily: "'Baskerville', Georgia, serif" },
  { name: '上海',      fontFamily: "'Songti SC', 'SimSun', serif" },
  { name: 'Sydney',    fontFamily: "Georgia, 'Times New Roman', serif" },
  { name: 'Firenze',   fontFamily: "'Book Antiqua', Palatino, serif" },
  { name: 'Singapore', fontFamily: "'Trebuchet MS', 'Century Gothic', sans-serif" },
  { name: 'Berlin',    fontFamily: "'Gill Sans', 'Gill Sans MT', sans-serif" },
  { name: '香港',      fontFamily: "'Songti SC', 'SimSun', serif" },
  { name: 'Marrakech', fontFamily: "Garamond, Georgia, serif" },
  { name: 'ヘルシンキ', fontFamily: "'Hiragino Mincho ProN', serif" },
  { name: 'Montréal',  fontFamily: "'Palatino Linotype', Palatino, serif" },
  { name: 'Nairobi',   fontFamily: "Georgia, serif" },
]

interface CityItem {
  name: string
  fontFamily: string
  top: number
  duration: number
  delay: number
  opacity: number
  fontSize: number
  fromRight: boolean
}

export function DriftingCities() {
  const [items, setItems] = useState<CityItem[]>([])

  useEffect(() => {
    setItems(
      CITIES.map((city) => ({
        ...city,
        top: 4 + Math.random() * 88,
        duration: 22 + Math.random() * 32,
        delay: -(Math.random() * 40),
        opacity: 0.1 + Math.random() * 0.18,
        fontSize: 12 + Math.random() * 14,
        fromRight: Math.random() > 0.5,
      }))
    )
  }, [])

  return (
    <>
      <style>{`
        @keyframes drift-ltr {
          from { transform: translateX(-110vw); }
          to   { transform: translateX(110vw); }
        }
        @keyframes drift-rtl {
          from { transform: translateX(110vw); }
          to   { transform: translateX(-110vw); }
        }
      `}</style>
      <div
        className="fixed inset-0 overflow-hidden pointer-events-none select-none"
        aria-hidden="true"
      >
        {items.map((item, i) => (
          <span
            key={i}
            style={{
              position: 'absolute',
              top: `${item.top}%`,
              left: 0,
              fontFamily: item.fontFamily,
              fontSize: `${item.fontSize}px`,
              opacity: item.opacity,
              color: 'var(--text-primary)',
              whiteSpace: 'nowrap',
              animation: `${item.fromRight ? 'drift-rtl' : 'drift-ltr'} ${item.duration}s ${item.delay}s linear infinite`,
            }}
          >
            {item.name}
          </span>
        ))}
      </div>
    </>
  )
}
