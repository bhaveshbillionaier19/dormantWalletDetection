import { Shield, Eye, Bell, Lock, Zap, ArrowRight, Monitor } from 'lucide-react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';
import { useNavigate, Link } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';

const features = [
  {
    icon: Eye,
    title: 'Real-Time Monitoring',
    description: 'Track dormant wallet activity 24/7 with intelligent detection algorithms.',
  },
  {
    icon: Bell,
    title: 'Instant Alerts',
    description: 'Receive immediate notifications when suspicious activity is detected.',
  },
  {
    icon: Lock,
    title: 'Secure Authentication',
    description: 'Sign in with your wallet using SIWE for maximum security.',
  },
  {
    icon: Zap,
    title: 'Risk Assessment',
    description: 'AI-powered risk scoring to evaluate transaction threats.',
  },
];

export default function Landing() {
  const { isConnected } = useAccount();
  const { isAuthenticated, signIn, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  return (
    <main className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Shield className="h-8 w-8 text-primary" />
            <span className="font-display text-xl font-bold text-foreground">
              Dormant Guardian
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link to="/monitor">
              <Button variant="outline" size="sm" className="gap-2 border-border">
                <Eye className="h-4 w-4" />
                <span className="hidden sm:inline">Public Monitor</span>
              </Button>
            </Link>
            <ConnectButton showBalance={false} />
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative flex min-h-screen items-center justify-center overflow-hidden pt-16">
        {/* Background effects */}
        <div className="absolute inset-0 bg-grid-pattern opacity-30" />
        <div className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute right-1/4 top-1/3 h-[400px] w-[400px] rounded-full bg-accent/5 blur-[100px]" />
        
        <div className="container relative z-10 mx-auto px-4 text-center">
          <div className="mx-auto max-w-4xl">
            {/* Badge */}
            <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-2 backdrop-blur-sm">
              <Shield className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-primary">Web3 Security Platform</span>
            </div>

            {/* Heading */}
            <h1 className="mb-6 font-display text-5xl font-bold leading-tight tracking-tight text-foreground md:text-7xl">
              <span className="text-gradient">Dormant Wallets</span>
              <br />
              Detection
            </h1>

            {/* Subheading */}
            <p className="mx-auto mb-10 max-w-2xl text-lg text-muted-foreground md:text-xl">
              AI-powered monitoring for your Crypto wallets. Get real-time alerts when dormant wallets get active.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              {!isConnected ? (
                <ConnectButton.Custom>
                  {({ openConnectModal }) => (
                    <Button
                      onClick={openConnectModal}
                      size="lg"
                      className="glow-primary group gap-2 bg-primary px-8 text-lg font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      Connect Wallet
                      <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                    </Button>
                  )}
                </ConnectButton.Custom>
              ) : !isAuthenticated ? (
                <Button
                  onClick={signIn}
                  disabled={isLoading}
                  size="lg"
                  className="glow-primary group gap-2 bg-primary px-8 text-lg font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  {isLoading ? 'Signing...' : 'Sign In with Ethereum'}
                  <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="lg"
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                className="border-border bg-secondary/50 px-8 text-lg text-foreground hover:bg-secondary"
              >
                Learn More
              </Button>
            </div>

            {/* Public Watch Section */}
            <div className="mt-8 flex flex-col items-center">
              <Link to="/monitor">
                <Button
                  variant="outline"
                  size="lg"
                  className="glow-primary gap-2 border-primary/50 bg-primary/10 px-8 text-lg text-primary hover:bg-primary/20"
                >
                  <Eye className="h-5 w-5" />
                  Public Watch
                </Button>
              </Link>
              <p className="mt-3 max-w-md text-sm text-muted-foreground">
                View real-time monitoring of all registered wallets publicly. No sign-in required — track dormant wallet activity as it happens.
              </p>
            </div>
          </div>

          {/* Floating security indicators */}
          <div className="absolute left-10 top-1/3 animate-float hidden lg:block">
            <div className="rounded-lg border border-primary/30 bg-card/80 p-3 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 animate-pulse rounded-full bg-primary" />
                <span className="text-xs text-muted-foreground">Monitoring Active</span>
              </div>
            </div>
          </div>
          
          <div className="absolute right-10 top-1/2 hidden animate-float lg:block" style={{ animationDelay: '2s' }}>
            <div className="rounded-lg border border-accent/30 bg-card/80 p-3 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-accent" />
                <span className="text-xs text-muted-foreground">256-bit Secured</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative border-t border-border bg-card/30 py-24">
        <div className="container mx-auto px-4">
          <div className="mb-16 text-center">
            <h2 className="mb-4 font-display text-3xl font-bold text-foreground md:text-4xl">
              How We Do That
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="group rounded-xl border border-border bg-card/50 p-6 transition-all hover:border-primary/50 hover:bg-card"
              >
                <div className="mb-4 inline-flex rounded-lg bg-primary/10 p-3">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 font-display text-lg font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-background py-8">
        <div className="container mx-auto flex items-center justify-center px-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span className="font-display text-sm text-muted-foreground">
              Dormant Guardian © 2025
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
}
