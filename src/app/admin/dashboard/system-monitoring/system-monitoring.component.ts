import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import {
  LucideAngularModule,
  Activity,
  Database,
  Mail,
  HardDrive,
  Cpu,
  Clock,
  TrendingUp,
  Globe,
  AlertCircle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Zap,
  Server,
  BarChart2,
} from "lucide-angular";

@Component({
  selector: "app-system-monitoring",
  standalone: false,
  templateUrl: "./system-monitoring.component.html",
  styleUrl: "./system-monitoring.component.scss",
})
export class SystemMonitoringComponent {
  Activity = Activity;
  Database = Database;
  Mail = Mail;
  HardDrive = HardDrive;
  Cpu = Cpu;
  Clock = Clock;
  TrendingUp = TrendingUp;
  Globe = Globe;
  AlertCircle = AlertCircle;
  CheckCircle = CheckCircle;
  XCircle = XCircle;
  RefreshCw = RefreshCw;
  Zap = Zap;
  Server = Server;
  BarChart2 = BarChart2;

  page = 1;
  pageSize = 8;

  get totalPages(): number {
    return Math.ceil(this.httpTraces.length / this.pageSize);
  }

  get paginatedTraces() {
    const start = (this.page - 1) * this.pageSize;
    return this.httpTraces.slice(start, start + this.pageSize);
  }

  nextPage() {
    this.page = Math.min(this.page + 1, this.totalPages);
  }

  prevPage() {
    this.page = Math.max(this.page - 1, 1);
  }

  get startRecord(): number {
    return (this.page - 1) * this.pageSize + 1;
  }

  get endRecord(): number {
    return Math.min(this.page * this.pageSize, this.httpTraces.length);
  }

  systemData: SystemData = {
    status: "UP",
    db: { status: "UP", type: "PostgreSQL", connections: 45 },
    mail: { status: "UP", server: "smtp.example.com" },
    diskSpace: { status: "UP", total: 500, free: 320, threshold: 10 },
    processors: 8,
    uptime: 0,
  };

  metrics: Metrics = {
    jvmMemory: { used: 512, max: 1024 },
    httpRequests: { total: 15420, success: 14980, errors: 440 },
    responseTime: { avg: 245, p95: 890, p99: 1240 },
    threadPool: { active: 12, max: 200 },
  };

  httpTraces: HttpTrace[] = [
    {
      id: 1,
      method: "GET",
      uri: "/api/users",
      status: 200,
      time: 124,
      timestamp: Date.now() - 5000,
    },
    {
      id: 2,
      method: "POST",
      uri: "/api/orders",
      status: 201,
      time: 340,
      timestamp: Date.now() - 12000,
    },
    {
      id: 3,
      method: "GET",
      uri: "/api/products",
      status: 200,
      time: 89,
      timestamp: Date.now() - 18000,
    },
    {
      id: 4,
      method: "PUT",
      uri: "/api/users/123",
      status: 200,
      time: 210,
      timestamp: Date.now() - 25000,
    },
    {
      id: 5,
      method: "DELETE",
      uri: "/api/products/45",
      status: 500,
      time: 2100,
      timestamp: Date.now() - 32000,
    },
    {
      id: 6,
      method: "GET",
      uri: "/api/analytics",
      status: 200,
      time: 156,
      timestamp: Date.now() - 40000,
    },
    {
      id: 7,
      method: "POST",
      uri: "/api/auth/login",
      status: 401,
      time: 95,
      timestamp: Date.now() - 48000,
    },
        {
      id: 1,
      method: "GET",
      uri: "/api/users",
      status: 200,
      time: 124,
      timestamp: Date.now() - 5000,
    },
    {
      id: 2,
      method: "POST",
      uri: "/api/orders",
      status: 201,
      time: 340,
      timestamp: Date.now() - 12000,
    },
    {
      id: 3,
      method: "GET",
      uri: "/api/products",
      status: 200,
      time: 89,
      timestamp: Date.now() - 18000,
    },
    {
      id: 4,
      method: "PUT",
      uri: "/api/users/123",
      status: 200,
      time: 210,
      timestamp: Date.now() - 25000,
    },
    {
      id: 5,
      method: "DELETE",
      uri: "/api/products/45",
      status: 500,
      time: 2100,
      timestamp: Date.now() - 32000,
    },
    {
      id: 6,
      method: "GET",
      uri: "/api/analytics",
      status: 200,
      time: 156,
      timestamp: Date.now() - 40000,
    },
    {
      id: 7,
      method: "POST",
      uri: "/api/auth/login",
      status: 401,
      time: 95,
      timestamp: Date.now() - 48000,
    },
  ];

  autoRefresh = true;
  private uptimeInterval: any;
  private refreshInterval: any;

  ngOnInit() {
    // Uptime counter
    this.uptimeInterval = setInterval(() => {
      this.systemData.uptime++;
    }, 1000);

    // Auto-refresh metrics
    this.startAutoRefresh();
  }

  ngOnDestroy() {
    if (this.uptimeInterval) clearInterval(this.uptimeInterval);
    if (this.refreshInterval) clearInterval(this.refreshInterval);
  }

  toggleAutoRefresh() {
    this.autoRefresh = !this.autoRefresh;
    if (this.autoRefresh) {
      this.startAutoRefresh();
    } else {
      clearInterval(this.refreshInterval);
    }
  }

  private startAutoRefresh() {
    if (!this.autoRefresh) return;
    this.refreshInterval = setInterval(() => {
      this.metrics = {
        ...this.metrics,
        jvmMemory: {
          ...this.metrics.jvmMemory,
          used: Math.min(
            this.metrics.jvmMemory.max,
            Math.max(400, this.metrics.jvmMemory.used + Math.random() * 10 - 5),
          ),
        },
        httpRequests: {
          total:
            this.metrics.httpRequests.total + Math.floor(Math.random() * 5),
          success:
            this.metrics.httpRequests.success + Math.floor(Math.random() * 4),
          errors:
            this.metrics.httpRequests.errors + Math.floor(Math.random() * 2),
        },
        threadPool: {
          ...this.metrics.threadPool,
          active: Math.max(
            5,
            Math.min(
              this.metrics.threadPool.max,
              this.metrics.threadPool.active +
                Math.floor(Math.random() * 3 - 1),
            ),
          ),
        },
      };
    }, 5000);
  }

  formatUptime(seconds: number): string {
    const hrs = Math.floor(seconds / 3600)
      .toString()
      .padStart(2, "0");
    const mins = Math.floor((seconds % 3600) / 60)
      .toString()
      .padStart(2, "0");
    const secs = (seconds % 60).toString().padStart(2, "0");
    return `${hrs}:${mins}:${secs}`;
  }

  formatBytes(gb: number): string {
    return `${gb} GB`;
  }

  getStatusColor(status: string): string {
    switch (status) {
      case "UP":
        return "text-emerald-600 bg-emerald-50 border-emerald-200";
      case "DOWN":
        return "text-red-600 bg-red-50 border-red-200";
      case "WARNING":
        return "text-amber-600 bg-amber-50 border-amber-200";
      default:
        return "text-gray-600 bg-gray-50 border-gray-200";
    }
  }

  getStatusIcon(status: string): any {
    switch (status) {
      case "UP":
        return this.CheckCircle;
      case "DOWN":
        return this.XCircle;
      case "WARNING":
        return this.AlertCircle;
      default:
        return this.AlertCircle;
    }
  }

  getMethodColor(method: string): string {
    switch (method) {
      case "GET":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "POST":
        return "bg-green-50 text-green-700 border-green-200";
      case "PUT":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "DELETE":
        return "bg-red-50 text-red-700 border-red-200";
      default:
        return "bg-gray-50 text-gray-700 border-gray-200";
    }
  }

  getStatusCodeColor(status: number): string {
    if (status >= 200 && status < 300)
      return "text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md font-semibold";
    if (status >= 300 && status < 400)
      return "text-blue-600 bg-blue-50 px-2 py-1 rounded-md font-semibold";
    if (status >= 400 && status < 500)
      return "text-amber-600 bg-amber-50 px-2 py-1 rounded-md font-semibold";
    return "text-red-600 bg-red-50 px-2 py-1 rounded-md font-semibold";
  }

  getResponseTimeColor(time: number): string {
    if (time > 1000) return "text-red-600";
    if (time > 500) return "text-amber-600";
    return "text-emerald-600";
  }

  getMemoryPercentage(): number {
    return (this.metrics.jvmMemory.used / this.metrics.jvmMemory.max) * 100;
  }

  getMemoryBarColor(): string {
    const p = this.getMemoryPercentage();
    if (p > 80) return "bg-gradient-to-r from-red-500 to-rose-500";
    if (p > 60) return "bg-gradient-to-r from-amber-500 to-orange-500";
    return "bg-gradient-to-r from-purple-500 to-pink-500";
  }

  getDiskUsed(): number {
    return this.systemData.diskSpace.total - this.systemData.diskSpace.free;
  }

  getDiskPercentage(): number {
    return (this.getDiskUsed() / this.systemData.diskSpace.total) * 100;
  }

  getDiskBarColor(): string {
    const p = this.getDiskPercentage();
    if (p > 80) return "bg-gradient-to-r from-red-500 to-rose-500";
    if (p > 60) return "bg-gradient-to-r from-amber-500 to-orange-500";
    return "bg-gradient-to-r from-blue-500 to-cyan-500";
  }

  getThreadPercentage(): number {
    return (this.metrics.threadPool.active / this.metrics.threadPool.max) * 100;
  }

  getThreadBarColor(): string {
    const p = this.getThreadPercentage();
    if (p > 80) return "bg-gradient-to-r from-red-500 to-rose-500";
    if (p > 60) return "bg-gradient-to-r from-amber-500 to-orange-500";
    return "bg-gradient-to-r from-emerald-500 to-teal-500";
  }

  getSuccessRate(): string {
    return (
      (this.metrics.httpRequests.success / this.metrics.httpRequests.total) *
      100
    ).toFixed(1);
  }
}

interface SystemData {
  status: string;
  db: { status: string; type: string; connections: number };
  mail: { status: string; server: string };
  diskSpace: { status: string; total: number; free: number; threshold: number };
  processors: number;
  uptime: number;
}

interface Metrics {
  jvmMemory: { used: number; max: number };
  httpRequests: { total: number; success: number; errors: number };
  responseTime: { avg: number; p95: number; p99: number };
  threadPool: { active: number; max: number };
}

interface HttpTrace {
  id: number;
  method: string;
  uri: string;
  status: number;
  time: number;
  timestamp: number;
}
