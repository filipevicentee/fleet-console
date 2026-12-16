export default function Spinner({ size = 40, stroke = 2, color = 'currentColor' }: { size?: number; stroke?: number; color?: string }) {
  return (
    <div className="relative flex items-center justify-start" style={{ width: size, height: size }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={i}
          className="absolute top-0 left-1/2 flex items-start"
          style={{ transform: `rotate(${(360 / -12) * (i + 1)}deg)`, width: `${stroke}px`, height: '100%', marginLeft: `-${stroke / 2}px` }}
        >
          <div
            className="w-full rounded-full"
            style={{
              height: '22%',
              backgroundColor: color,
              animation: 'spinner-fade 1000ms ease-in-out infinite',
              animationDelay: `${(1000 / -12) * (i + 1)}ms`,
              transformOrigin: 'center bottom',
            }}
          />
        </div>
      ))}
    </div>
  )
}
