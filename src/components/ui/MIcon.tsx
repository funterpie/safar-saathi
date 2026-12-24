"use client";
// Material Symbols names used in the Stitch designs -> lucide-react equivalents.
import {
  Activity, ArrowLeft, ArrowRight, BadgeCheck, Bus, Car, CheckCircle2, ChevronRight, Circle, CircleCheck,
  CirclePlus, Copy, Flag, History, Home, ImagePlus, Inbox, Info, Languages, LocateFixed, LogOut, Mail, Map,
  MapPin, MapPinPlus, Megaphone, Mic, Milestone, MonitorSmartphone, Moon, OctagonX, Pencil,
  Phone, QrCode, Route, ScanLine, Send, Share2, Shield, ShieldCheck, Siren, Star, TriangleAlert,
  User, Users, Wallet, WifiOff, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const ICONS: Record<string, LucideIcon> = {
  qr_code_2: QrCode,
  qr_code_scanner: ScanLine,
  account_balance_wallet: Wallet,
  directions_bus: Bus,
  shield: Shield,
  verified_user: ShieldCheck,
  verified: BadgeCheck,
  home: Home,
  route: Route,
  check_circle: CheckCircle2,
  radio_button_checked: CircleCheck,
  radio_button_unchecked: Circle,
  translate: Languages,
  warning: TriangleAlert,
  sos: Siren,
  emergency_share: Share2,
  error: OctagonX,
  call: Phone,
  star: Star,
  share_location: LocateFixed,
  share: Share2,
  family_restroom: Users,
  steering_wheel_heat: Car,
  hail: Car,
  send: Send,
  map: Map,
  inbox: Inbox,
  arrow_back: ArrowLeft,
  arrow_forward: ArrowRight,
  chevron_right: ChevronRight,
  wifi_off: WifiOff,
  person: User,
  info: Info,
  add_circle: CirclePlus,
  add: CirclePlus,
  progress_activity: Activity,
  mail: Mail,
  close: X,
  report: Flag,
  pin_drop: MapPin,
  add_location_alt: MapPinPlus,
  nights_stay: Moon,
  monitoring: MonitorSmartphone,
  mic: Mic,
  logout: LogOut,
  history: History,
  edit: Pencil,
  departure_board: Milestone,
  content_copy: Copy,
  campaign: Megaphone,
  add_a_photo: ImagePlus,
};

/** Render a Stitch material-symbols name as a lucide icon. */
export function MIcon({ name, className = "", filled = false }: { name: string; className?: string; filled?: boolean }) {
  const Icon = ICONS[name] ?? Circle;
  return <Icon className={className} fill={filled ? "currentColor" : "none"} aria-hidden="true" />;
}
