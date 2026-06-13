import { Tabs } from 'expo-router'
import { StyleSheet } from 'react-native'
import Svg, { Path, Circle, Rect } from 'react-native-svg'

function HomeIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9.5z"
        stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9 21V13h6v8"
        stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

function ListIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M8 6h13M8 12h13M8 18h13"
        stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Circle cx={3.5} cy={6} r={1} fill={color} />
      <Circle cx={3.5} cy={12} r={1} fill={color} />
      <Circle cx={3.5} cy={18} r={1} fill={color} />
    </Svg>
  )
}

function BudgetIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={1.7} />
      <Path d="M12 7v5l3 3" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

function WalletIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={2} y={5} width={20} height={14} rx={2} stroke={color} strokeWidth={1.7} />
      <Path d="M2 10h20" stroke={color} strokeWidth={1.7} />
      <Circle cx={17} cy={15} r={1.2} fill={color} />
    </Svg>
  )
}

function GridIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={3} y={3} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.7} />
      <Rect x={14} y={3} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.7} />
      <Rect x={3} y={14} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.7} />
      <Rect x={14} y={14} width={7} height={7} rx={1.5} stroke={color} strokeWidth={1.7} />
    </Svg>
  )
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: '#111111',
        tabBarInactiveTintColor: '#AAAAAA',
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen name="index"        options={{ title: 'Home',         tabBarIcon: ({ color }) => <HomeIcon color={color as string} /> }} />
      <Tabs.Screen name="transactions" options={{ title: 'Transactions', tabBarIcon: ({ color }) => <ListIcon color={color as string} /> }} />
      <Tabs.Screen name="budgets"      options={{ title: 'Budgets',      tabBarIcon: ({ color }) => <BudgetIcon color={color as string} /> }} />
      <Tabs.Screen name="wallets"      options={{ title: 'Wallets',      tabBarIcon: ({ color }) => <WalletIcon color={color as string} /> }} />
      <Tabs.Screen name="more"         options={{ title: 'More',         tabBarIcon: ({ color }) => <GridIcon color={color as string} /> }} />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopColor:  '#E5E5E5',
    borderTopWidth:  StyleSheet.hairlineWidth,
    height: 80,
    paddingBottom: 16,
    paddingTop: 8,
  },
  label: {
    fontSize: 10,
    fontWeight: '500',
  },
})
