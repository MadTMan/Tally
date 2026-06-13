import Svg, { Path } from 'react-native-svg'

export function EnsoIcon({ size = 32, color = '#CCCCCC' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Path
        d="M50 10 A40 40 0 1 1 20 80"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  )
}
