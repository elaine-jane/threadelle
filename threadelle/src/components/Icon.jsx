import {
  ArrowDown, ArrowLeft, ArrowUp, Check, ChevronDown, CircleCheck, CircleCheckBig, CircleOff, ClipboardList, Clock, Copy, CreditCard, HandCoins, LogOut,
  MessageCircle, Palette, Plus, RotateCcw, Smartphone, Store, Trash2, TrendingUp, TriangleAlert, Truck, Undo2, Upload, User, Users, Wallet, X,
} from 'lucide-react';

// The T-shirt, polo and hoodie are "t-shirt", "shirt-folded" and "hoodie" from Phosphor Icons
// (MIT License, Copyright (c) 2023 Phosphor Icons). The empty edge of the polo and hoodie
// pictures is cut off, so they are as big as the T-shirt, which fills its whole picture.
function phosphor(path, viewBox = '14 14 228 228') {
  return function PhosphorIcon({ size, ...rest }) {
    return (
      <svg width={size} height={size} viewBox={viewBox} fill="currentColor" {...rest}>
        <path d={path} />
      </svg>
    );
  };
}

const TShirt = phosphor(
  'M247.59,61.22,195.83,33A8,8,0,0,0,192,32H160a8,8,0,0,0-8,8,24,24,0,0,1-48,0,8,8,0,0,0-8-8H64a8,8,0,0,0-3.84,1L8.41,61.22A15.76,15.76,0,0,0,1.82,82.48l19.27,36.81A16.37,16.37,0,0,0,35.67,128H56v80a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V128h20.34a16.37,16.37,0,0,0,14.58-8.71l19.27-36.81A15.76,15.76,0,0,0,247.59,61.22ZM35.67,112a.62.62,0,0,1-.41-.13L16.09,75.26,56,53.48V112ZM184,208H72V48h16.8a40,40,0,0,0,78.38,0H184Zm36.75-96.14a.55.55,0,0,1-.41.14H200V53.48l39.92,21.78Z',
  '0 0 256 256'
);
const Polo = phosphor(
  'M200,40H179.31L165.66,26.34h0A8,8,0,0,0,160,24H96a8,8,0,0,0-5.66,2.34h0L76.69,40H56A16,16,0,0,0,40,56V208a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40ZM128,65.58,111,40h34.1Zm33.24-21L168,51.31V104L138.57,78.56ZM88,51.31l6.76-6.75,22.67,34L88,104ZM56,56H72v48a15.85,15.85,0,0,0,9.21,14.49A16.1,16.1,0,0,0,88,120a15.89,15.89,0,0,0,10.2-3.73.52.52,0,0,0,.11-.1L120,97.48V208H56ZM200,208H136V97.48l21.65,18.7a.52.52,0,0,0,.11.1A15.89,15.89,0,0,0,168,120a16.1,16.1,0,0,0,6.83-1.54A15.85,15.85,0,0,0,184,104V56h16Z'
);
const Hoodie = phosphor(
  'M237.31,120.53,183,39.12A16,16,0,0,0,169.73,32H86.27A16,16,0,0,0,73,39.12L18.69,120.53a16,16,0,0,0-2.13,13.09L38,212.21A16,16,0,0,0,53.43,224H80a16,16,0,0,0,16-16V192h64v16a16,16,0,0,0,16,16h26.57A16,16,0,0,0,218,212.21l21.44-78.59A16,16,0,0,0,237.31,120.53ZM80,176V69l24,14.15V136a8,8,0,0,0,16,0V92.57l3.94,2.32a8,8,0,0,0,8.12,0L136,92.57V128a8,8,0,0,0,16,0V83.14L176,69V176ZM169.73,48l2.92,4.39L128,78.71,83.35,52.39,86.27,48ZM80,208H53.43L32,129.41l32-48V176a16,16,0,0,0,16,16Zm122.57,0H176V192a16,16,0,0,0,16-16V81.41l32,48Z'
);

// No icon set had a jersey: this one is drawn with the same line as the Phosphor icons
function Jersey({ size, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="14 14 228 228" fill="none" stroke="currentColor" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <path d="M88 32h16a24 24 0 0 0 48 0h16v40a32 32 0 0 0 32 32v104a16 16 0 0 1-16 16H72a16 16 0 0 1-16-16v-104a32 32 0 0 0 32-32z" />
      <path d="M116 138l16-10v56" />
    </svg>
  );
}

// Every icon of the app, by name
const ICONS = {
  active: CircleCheck, copy: Copy, down: ArrowDown, straighten: RotateCcw, undo: Undo2, up: ArrowUp, alert: TriangleAlert, back: ArrowLeft, balance: Wallet, card: CreditCard, check: Check, chevron: ChevronDown,
  clock: Clock, close: X, done: CircleCheckBig, hoodie: Hoodie, inactive: CircleOff, jersey: Jersey, message: MessageCircle,
  orders: ClipboardList, palette: Palette, payment: HandCoins, phone: Smartphone, plus: Plus, polo: Polo, profit: TrendingUp,
  shop: Store, signout: LogOut, trash: Trash2, truck: Truck, tshirt: TShirt, upload: Upload, user: User, users: Users,
};

// <Icon name="truck" size={20} />   Decoration only: always keep the word next to it.
export default function Icon({ name, size = 16 }) {
  const Svg = ICONS[name];
  return <Svg size={size} className="ico" aria-hidden="true" focusable="false" />;
}
