import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, MessageSquare, Bell, Users, Zap, Droplets } from 'lucide-react';
import { Button } from '@/components/ui/button';

const FEATURES = [
  { icon: Shield, title: 'AI Safety Precautions', desc: 'Upload a photo and get instant safety tips before help arrives', color: 'text-red-500', bg: 'bg-red-50' },
  { icon: MessageSquare, title: 'Multilingual Chatbot', desc: 'Ask questions in Kannada, Hindi or English, by text or voice', color: 'text-blue-500', bg: 'bg-blue-50' },
  { icon: Bell, title: 'Government Schemes', desc: 'Find schemes you may be eligible for and apply directly', color: 'text-amber-500', bg: 'bg-amber-50' },
  { icon: Zap, title: 'Electrical Issues', desc: 'Report power cuts, broken wires, and pole damage quickly', color: 'text-yellow-500', bg: 'bg-yellow-50' },
  { icon: Droplets, title: 'Water & Drainage', desc: 'Report water supply failures and blocked drainage systems', color: 'text-cyan-500', bg: 'bg-cyan-50' },
  { icon: Users, title: 'Panchayat Dashboard', desc: 'Officials see reports prioritised by severity for quick action', color: 'text-green-500', bg: 'bg-green-50' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary via-green-700 to-green-900 text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute left-10 top-10 h-72 w-72 rounded-full bg-white blur-3xl" />
          <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-secondary blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-5xl px-6 py-20 text-center">
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur">
              🌿 ModernVillage
            </div>
            <h1 className="mb-4 text-4xl font-bold leading-tight md:text-6xl">
              Your Village,<br />
              <span className="text-secondary">Your Voice</span>
            </h1>
            <p className="mx-auto mb-10 max-w-2xl text-lg text-white/80 md:text-xl">
              Report problems in your village, get AI-powered safety guidance, and connect with your Panchayat, in Kannada, Hindi, or English.
            </p>
            <div className="flex flex-col justify-center gap-4 sm:flex-row">
              <Link to="/report">
                <Button size="lg" className="rounded-xl bg-secondary px-8 py-6 text-lg font-semibold text-secondary-foreground hover:bg-secondary/90">
                  📸 Report a Problem
                </Button>
              </Link>
              <Link to="/panchayat-login">
                <Button size="lg" variant="outline" className="rounded-xl border-white/40 bg-transparent px-8 py-6 text-lg text-white hover:bg-white/10">
                  🏛️ Panchayat Login
                </Button>
              </Link>
              <Link to="/manager-login">
                <Button size="lg" variant="outline" className="rounded-xl border-white/40 bg-transparent px-8 py-6 text-lg text-white hover:bg-white/10">
                  🧰 Manager Login
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Features */}
      <div className="mx-auto max-w-5xl px-6 py-20">
        <h2 className="mb-12 text-center text-3xl font-bold">How ModernVillage Helps</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              className="rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-lg"
            >
              <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${f.bg}`}>
                <f.icon className={`h-6 w-6 ${f.color}`} />
              </div>
              <h3 className="mb-2 text-lg font-semibold">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Call to action */}
      <div className="border-t border-border bg-primary/5 py-16 text-center">
        <h2 className="mb-4 text-2xl font-bold">Ready to report a problem?</h2>
        <p className="mb-8 text-muted-foreground">Help your village. Report. Resolve. Repeat.</p>
        <Link to="/report">
          <Button size="lg" className="rounded-xl bg-primary px-10 py-6 text-lg text-primary-foreground">Get Started →</Button>
        </Link>
      </div>
    </div>
  );
}
