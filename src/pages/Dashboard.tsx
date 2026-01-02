import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, LogOut, Wallet, Activity, AlertTriangle, Moon, Eye } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MonitoringControls } from '@/components/MonitoringControls';
import { AlertHistory } from '@/components/AlertHistory';
import { DormantTransactionsTable } from '@/components/DormantTransactionsTable';
import type { User } from '@/types/database';

export default function Dashboard() {
  const { isAuthenticated, isLoading, user: authUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(authUser);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, isLoading, navigate]);

  useEffect(() => {
    if (authUser) {
      setUser(authUser);
    }
  }, [authUser]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Shield className="h-12 w-12 animate-pulse text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const handleUserUpdate = (updatedUser: User) => {
    setUser(updatedUser);
  };

  return (
    <main className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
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
            <div className="hidden items-center gap-2 rounded-lg border border-border bg-secondary/50 px-4 py-2 sm:flex">
              <Wallet className="h-4 w-4 text-primary" />
              <span className="font-mono text-sm text-foreground">
                {formatAddress(user.wallet_address)}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={signOut}
              className="gap-2 border-border text-foreground hover:bg-destructive hover:text-destructive-foreground"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </Button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="container mx-auto px-4 pt-24 pb-12">
        {/* Welcome Header */}
        <div className="mb-8">
          <h1 className="mb-2 font-display text-3xl font-bold text-foreground">
            Welcome back
          </h1>
          <p className="text-muted-foreground">
            Monitor your wallet security and manage alerts from your dashboard.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="mb-8 grid gap-4 md:grid-cols-3">
          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Monitoring Status
              </CardTitle>
              <Activity className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div className={`h-2 w-2 rounded-full ${user.is_monitored ? 'bg-primary animate-pulse' : 'bg-muted-foreground'}`} />
                <span className="text-2xl font-bold text-foreground">
                  {user.is_monitored ? 'Active' : 'Inactive'}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Dormancy Threshold
              </CardTitle>
              <Wallet className="h-4 w-4 text-accent" />
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-foreground">
                {user.dormancy_threshold_days} days
              </span>
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Last Activity
              </CardTitle>
              <Activity className="h-4 w-4 text-[hsl(var(--glow-warning))]" />
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-foreground">
                {user.last_active_at
                  ? new Date(user.last_active_at).toLocaleDateString()
                  : 'Never'}
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Two Column Layout */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Monitoring Controls */}
          <MonitoringControls user={user} onUpdate={handleUserUpdate} />

          {/* Connected Wallet Card */}
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <Wallet className="h-5 w-5 text-primary" />
                Connected Wallet
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-secondary/30 p-4">
                <p className="mb-1 text-xs text-muted-foreground">Wallet Address</p>
                <p className="break-all font-mono text-sm text-foreground">
                  {user.wallet_address}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabbed Content - Transactions & Alerts */}
        <div className="mt-6">
          <Tabs defaultValue="transactions" className="w-full">
            <TabsList className="mb-4 bg-secondary/50 border border-border">
              <TabsTrigger value="transactions" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Moon className="h-4 w-4" />
                Dormant Transactions
              </TabsTrigger>
              <TabsTrigger value="alerts" className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <AlertTriangle className="h-4 w-4" />
                Alert History
              </TabsTrigger>
            </TabsList>
            <TabsContent value="transactions">
              <DormantTransactionsTable />
            </TabsContent>
            <TabsContent value="alerts">
              <AlertHistory />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </main>
  );
}
