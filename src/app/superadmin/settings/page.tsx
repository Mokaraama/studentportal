"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiClient } from "@/lib/api/client";
import { Eye, EyeOff, User, Shield, Key, Calendar, Mail, UserCheck, Users, ArrowLeft } from "lucide-react";

import { Badge } from "@/components/ui/badge";

interface SuperAdminData {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function SuperAdminSettingsPage() {
  const { toast } = useToast();
  const router = useRouter();
  
  const [superAdminData, setSuperAdminData] = useState<SuperAdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordData, setPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [adminPasswordData, setAdminPasswordData] = useState({
    adminEmail: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false);
  const [showAdminConfirmPassword, setShowAdminConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [adminPasswordError, setAdminPasswordError] = useState("");
  const [studentPasswordData, setStudentPasswordData] = useState({
    studentCode: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showStudentNewPassword, setShowStudentNewPassword] = useState(false);
  const [showStudentConfirmPassword, setShowStudentConfirmPassword] = useState(false);
  const [studentPasswordError, setStudentPasswordError] = useState("");

  useEffect(() => {
    const fetchSuperAdminData = async () => {
      try {
        const response = await apiClient.get<SuperAdminData>("/api/superadmin/profile");

        if (!response.success || !response.data) {
          throw new Error("Failed to fetch superadmin data");
        }

        setSuperAdminData(response.data);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to load your profile data";
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchSuperAdminData();
  }, [toast]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters long");
      return;
    }

    try {
      const response = await apiClient.post("/api/auth/change-password", {
        newPassword: passwordData.newPassword,
      });

      if (!response.success) {
        throw new Error(response.error?.message || "Failed to change password");
      }

      toast({
        title: "Success",
        description: "Password changed successfully. Please log in again.",
      });

      setTimeout(() => {
        router.push("/login/superadmin");
      }, 2000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to change password";
      setPasswordError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleAdminPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPasswordError("");

    if (adminPasswordData.newPassword !== adminPasswordData.confirmPassword) {
      setAdminPasswordError("New passwords do not match");
      return;
    }

    if (adminPasswordData.newPassword.length < 6) {
      setAdminPasswordError("Password must be at least 6 characters long");
      return;
    }

    try {
      const response = await apiClient.post(
        "/api/auth/change-password",
        {
          adminEmail: adminPasswordData.adminEmail,
          newPassword: adminPasswordData.newPassword,
        }
      );

      if (!response.success) {
        throw new Error(response.error?.message || "Failed to reset admin password");
      }

      toast({
        title: "Success",
        description: `Password reset successfully for admin ${adminPasswordData.adminEmail}`,
      });

      setAdminPasswordData({
        adminEmail: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to reset admin password";
      setAdminPasswordError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleStudentPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentPasswordError("");

    if (studentPasswordData.newPassword !== studentPasswordData.confirmPassword) {
      setStudentPasswordError("New passwords do not match");
      return;
    }

    if (studentPasswordData.newPassword.length < 6) {
      setStudentPasswordError("Password must be at least 6 characters long");
      return;
    }

    try {
      const response = await apiClient.post("/api/auth/change-password", {
        studentCode: studentPasswordData.studentCode,
        newPassword: studentPasswordData.newPassword,
      });

      if (!response.success) {
        throw new Error(response.error?.message || "Failed to reset student password");
      }

      toast({
        title: "Success",
        description: `Password updated successfully for student ${studentPasswordData.studentCode}`,
      });

      setStudentPasswordData({
        studentCode: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to reset student password";
      setStudentPasswordError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 px-4 max-w-6xl">
      <div className="flex items-center justify-between gap-4 mb-6">
        <Button
          variant="ghost"
          size="sm"
          className="gap-2"
          onClick={() => router.push("/superadmin/dashboard")}
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to dashboard</span>
        </Button>
        <div className="flex items-center gap-3">
          <Shield className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">SuperAdmin Settings</h1>
            <p className="text-muted-foreground">Manage your account and admin permissions</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 lg:w-[500px]">
          <TabsTrigger value="profile" className="flex items-center gap-2">
            <User className="h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="password" className="flex items-center gap-2">
            <Key className="h-4 w-4" />
            Password
          </TabsTrigger>
          <TabsTrigger value="admin-reset" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Admin Reset
          </TabsTrigger>
          <TabsTrigger value="student-reset" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Student Reset
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Personal Information Card */}
            <Card className="shadow-lg border-l-4 border-l-primary">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-xl">Personal Information</CardTitle>
                    <CardDescription>Your personal details and contact information</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <UserCheck className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <Label className="text-xs text-muted-foreground">Full Name</Label>
                    <div className="font-medium">{superAdminData?.name}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <Label className="text-xs text-muted-foreground">Email Address</Label>
                    <div className="font-medium">{superAdminData?.email}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Account Information Card */}
            <Card className="shadow-lg border-l-4 border-l-blue-500">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500/10 rounded-lg">
                    <Shield className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <CardTitle className="text-xl">Account Information</CardTitle>
                    <CardDescription>Your account details and status</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg bg-muted/50">
                    <Label className="text-xs text-muted-foreground">Role</Label>
                    <Badge variant="secondary" className="mt-1 bg-primary/10 text-primary">
                      SuperAdmin
                    </Badge>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <Label className="text-xs text-muted-foreground">Status</Label>
                    <div className="mt-1">
                      {superAdminData?.isActive ? (
                        <Badge variant="default" className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="destructive">Inactive</Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <Label className="text-xs text-muted-foreground">Account Created</Label>
                    <div className="font-medium">
                      {superAdminData?.createdAt ? format(new Date(superAdminData.createdAt), "PPP") : "N/A"}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Change Password Tab */}
        <TabsContent value="password">
          <Card className="shadow-lg border-l-4 border-l-green-500 max-w-2xl mx-auto">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-500/10 rounded-lg">
                  <Key className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <CardTitle className="text-xl">Change Password</CardTitle>
                  <CardDescription>Set a new password for your account</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="newPassword">New Password</Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showNewPassword ? "text" : "password"}
                        value={passwordData.newPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                        required
                        className="pr-10"
                        placeholder="Enter new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm New Password</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        value={passwordData.confirmPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                        required
                        className="pr-10"
                        placeholder="Confirm new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {passwordError && (
                  <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg">
                    {passwordError}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button type="submit" className="min-w-[140px]">
                    Update Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Reset Admin Password Tab */}
        <TabsContent value="admin-reset">
          <Card className="shadow-lg border-l-4 border-l-orange-500 max-w-2xl mx-auto">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-500/10 rounded-lg">
                  <Shield className="h-5 w-5 text-orange-500" />
                </div>
                <div>
                  <CardTitle className="text-xl">Reset Admin Password</CardTitle>
                  <CardDescription>Reset password for admin accounts</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAdminPasswordReset} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="adminEmail">Admin Email</Label>
                  <Input
                    id="adminEmail"
                    type="email"
                    placeholder="admin@example.com"
                    value={adminPasswordData.adminEmail}
                    onChange={(e) => setAdminPasswordData({ ...adminPasswordData, adminEmail: e.target.value })}
                    required
                    className="w-full"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="adminNewPassword">New Password</Label>
                    <div className="relative">
                      <Input
                        id="adminNewPassword"
                        type={showAdminNewPassword ? "text" : "password"}
                        value={adminPasswordData.newPassword}
                        onChange={(e) => setAdminPasswordData({ ...adminPasswordData, newPassword: e.target.value })}
                        required
                        className="pr-10"
                        placeholder="Enter new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowAdminNewPassword(!showAdminNewPassword)}
                      >
                        {showAdminNewPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="adminConfirmPassword">Confirm Password</Label>
                    <div className="relative">
                      <Input
                        id="adminConfirmPassword"
                        type={showAdminConfirmPassword ? "text" : "password"}
                        value={adminPasswordData.confirmPassword}
                        onChange={(e) => setAdminPasswordData({ ...adminPasswordData, confirmPassword: e.target.value })}
                        required
                        className="pr-10"
                        placeholder="Confirm password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowAdminConfirmPassword(!showAdminConfirmPassword)}
                      >
                        {showAdminConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {adminPasswordError && (
                  <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg">
                    {adminPasswordError}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button type="submit" className="min-w-[160px]">
                    Reset Admin Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="student-reset">
          <Card className="shadow-lg border-l-4 border-l-purple-500 max-w-2xl mx-auto">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-500/10 rounded-lg">
                  <Users className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <CardTitle className="text-xl">Reset Student Password</CardTitle>
                  <CardDescription>Reset password for student accounts</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleStudentPasswordReset} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="studentCode">Student Code</Label>
                  <Input
                    id="studentCode"
                    type="text"
                    placeholder="Enter student code (e.g., FCIT/25/M001)"
                    value={studentPasswordData.studentCode}
                    onChange={(e) => setStudentPasswordData({ ...studentPasswordData, studentCode: e.target.value })}
                    required
                    className="w-full"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="studentNewPassword">New Password</Label>
                    <div className="relative">
                      <Input
                        id="studentNewPassword"
                        type={showStudentNewPassword ? "text" : "password"}
                        value={studentPasswordData.newPassword}
                        onChange={(e) => setStudentPasswordData({ ...studentPasswordData, newPassword: e.target.value })}
                        required
                        className="pr-10"
                        placeholder="Enter new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowStudentNewPassword(!showStudentNewPassword)}
                      >
                        {showStudentNewPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="studentConfirmPassword">Confirm Password</Label>
                    <div className="relative">
                      <Input
                        id="studentConfirmPassword"
                        type={showStudentConfirmPassword ? "text" : "password"}
                        value={studentPasswordData.confirmPassword}
                        onChange={(e) => setStudentPasswordData({ ...studentPasswordData, confirmPassword: e.target.value })}
                        required
                        className="pr-10"
                        placeholder="Confirm password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowStudentConfirmPassword(!showStudentConfirmPassword)}
                      >
                        {showStudentConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {studentPasswordError && (
                  <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg">
                    {studentPasswordError}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button type="submit" className="min-w-[160px]">
                    Reset Student Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}