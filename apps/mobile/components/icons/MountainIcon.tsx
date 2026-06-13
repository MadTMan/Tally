import Svg, { Path } from 'react-native-svg'

export function MountainIcon({ width = 200, height = 80, color = '#D8D5CF' }: { width?: number; height?: number; color?: string }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 500 200" fill="none">
      <Path
        d="M0 180 L90 90 L160 150 L250 40 L340 150 L430 80 L500 180 Z"
        fill={color}
      />
    </Svg>
  )
}
