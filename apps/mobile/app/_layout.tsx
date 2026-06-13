import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif'
import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold } from '@expo-google-fonts/geist'
import { Colors } from '../theme'
import { StoreProvider } from '../store'

export default function RootLayout() {
  const [loaded] = useFonts({
    'InstrumentSerif-Italic': InstrumentSerif_400Regular_Italic,
    'Geist-Regular': Geist_400Regular,
    'Geist-Medium': Geist_500Medium,
    'Geist-SemiBold': Geist_600SemiBold,
  })

  if (!loaded) {
    return <View style={{ flex: 1, backgroundColor: Colors.bg }} />
  }

  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bg } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </StoreProvider>
  )
}
