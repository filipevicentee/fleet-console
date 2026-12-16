import sprite from '../assets/indie-logo-sprite.png'

// The Figma file uses one image for both the round mark and the "iNDiE" wordmark, cropped differently.
export function LogoMark() {
  return (
    <span className="relative block size-7 shrink-0 overflow-hidden">
      <img src={sprite} alt="" className="absolute top-[-64.06%] left-[-19.56%] h-[228.13%] w-[342.69%] max-w-none" />
    </span>
  )
}

export function LogoWordmark() {
  return (
    <span className="relative block h-[16.786px] w-[47px] shrink-0 overflow-hidden">
      <img src={sprite} alt="" className="absolute top-[-84.82%] left-[-61.57%] h-[319.38%] w-[171.35%] max-w-none" />
    </span>
  )
}
