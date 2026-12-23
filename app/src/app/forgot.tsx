import { ScrollView, View } from 'react-native'
import { Icon } from '@/components/icon'
import { Bar, Btn, Card, Foot, Row, ScreenStatusBar, Title } from '@/components/ui'
import { callShop, messageShop, useContact } from '@/lib/shop'
import { C, S } from '@/lib/theme'

/** There is no e-mail that resets a password yet: the shop checks who is asking and gives a new one (admin Shop settings > Customer forgot their password). */
export default function Forgot() {
  const contact = useContact()
  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" /><Bar />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: S.xl, paddingBottom: S.xl, gap: S.xl }}>
        <View style={{ width: 112, height: 112, borderRadius: 36, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name="headset" size={58} /></View>
        <Title sub="Call the shop. We check it is you and give you a new password.">We will help you back in</Title>
        <Card style={{ paddingVertical: S.xs }}>
          <Row icon="user" title="Tell us your name and e-mail" sub="The ones on your account" />
          <Row icon="lock-simple" title="Get a new password" sub="We read it out on the call" />
          <Row icon="clock" title={contact.hours} sub="When we answer" last />
        </Card>
      </ScrollView>
      <Foot>
        <Btn title="Call the shop" sub={contact.phone} icon="phone" onPress={callShop} />
        {!!contact.whatsapp && <Btn title="Message on WhatsApp" kind="soft" icon="whatsapp-logo" onPress={() => messageShop('Hello, I forgot my password.')} />}
      </Foot>
    </View>
  )
}
