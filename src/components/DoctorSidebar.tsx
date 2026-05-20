import { LayoutDashboard, Users, FileText, Activity, BarChart3, BookOpen, LogOut, Sparkles } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/lib/auth";

const items = [
  { title: "AI Cases", url: "/doctor/cases", icon: Sparkles },
  { title: "New Cases", url: "/doctor", icon: LayoutDashboard },
  { title: "All Patients", url: "/doctor?filter=all", icon: Users },
  { title: "Urgent", url: "/doctor?filter=high", icon: Activity },
  { title: "Reviewed", url: "/doctor?filter=reviewed", icon: FileText },
  { title: "Analytics", url: "/doctor/analytics", icon: BarChart3 },
  { title: "Guidelines", url: "/education", icon: BookOpen },
];

export const DoctorSidebar = () => {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { signOut, user } = useAuth();

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-hero-gradient shadow-glow flex-shrink-0">
            <Activity className="h-5 w-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <p className="font-display font-bold">MediRoute</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Clinician</p>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((it) => (
                <SidebarMenuItem key={it.url + it.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={it.url}
                      end
                      className="hover:bg-sidebar-accent"
                      activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                    >
                      <it.icon className="h-4 w-4" />
                      {!collapsed && <span>{it.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3">
        {!collapsed && user && (
          <p className="text-xs text-muted-foreground truncate px-2 mb-2">{user.email}</p>
        )}
        <SidebarMenuButton onClick={signOut} className="hover:bg-sidebar-accent">
          <LogOut className="h-4 w-4" />
          {!collapsed && <span>Sign out</span>}
        </SidebarMenuButton>
      </SidebarFooter>
    </Sidebar>
  );
};
