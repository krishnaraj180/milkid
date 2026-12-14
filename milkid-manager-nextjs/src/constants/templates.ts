import type { MessageTemplate } from '@/types/milkid';

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: 'welcome-en',
    title: 'Welcome (English)',
    text: 'Hello! This is Milkid – fresh farm milk from Villupuram, delivered every morning in clean glass bottles. Reply with your address and daily quantity to start. Thank you!',
  },
  {
    id: 'welcome-ta',
    title: 'வரவேற்பு (Tamil)',
    text: 'வணக்கம்! Milkid – விழுப்புரம் பண்ணையிலிருந்து தினமும் காலை சுத்தமான கண்ணாடி பாட்டிலில் புதிய பால். உங்கள் முகவரி மற்றும் தினசரி அளவை தெரிவித்தால் விநியோகம் தொடங்குவோம். நன்றி!',
  },
  {
    id: 'bill-reminder',
    title: 'Monthly bill reminder',
    text: 'Hello, your Milkid bill for this month is ₹____. Please pay by UPI to ____ . Kindly keep empty bottles ready for pickup. Thank you!',
  },
  {
    id: 'holiday-notice',
    title: 'Holiday notice',
    text: 'Dear customers, there will be no Milkid delivery on ____ . We will resume on ____ . Sorry for the inconvenience.',
  },
  {
    id: 'price-change',
    title: 'Price change',
    text: 'Dear customers, from ____ the Milkid price will be ₹__ per litre due to higher feed costs. Thank you for your support!',
  },
  {
    id: 'referral-offer',
    title: 'Referral offer',
    text: 'Love your Milkid milk? Refer a friend – when they subscribe, you both get ₹__ off your next bill.',
  },
];
