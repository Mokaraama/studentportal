"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { apiClient } from "@/lib/api/client";
import { getAuthData } from "@/lib/auth/client";
import { Eye, EyeOff, ArrowLeft, User, Shield, Phone, Calendar, BookOpen, Building, BadgeCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Student data interface definition
interface StudentData {
  id: string;
  name: string;
  studentCode: string;
  user: {
    id: string;
    email: string;
    phone?: string;
    role: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  };
  faculty: string;
  department?: {
    id: string;
    name: string;
  };
  entryYear: number;
  currentSemester: number;
  shift: string;
}

export default function StudentSettingsPage() {
  const { toast } = useToast();
  const router = useRouter();
  
  const [studentData, setStudentData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [passwordError, setPasswordError] = useState("");
  const [mustChangePassword, setMustChangePassword] = useState(false);


  useEffect(() => {
    const fetchStudentData = async () => {
      try {
        const response = await apiClient.get<StudentData>("/api/student/profile");
        if (!response.data) {
          throw new Error("Failed to fetch student data");
        }
        
        function isStudentData(obj: unknown): obj is StudentData {
          if (!obj || typeof obj !== 'object') return false;
          const o = obj as Record<string, unknown>;
          return (
            typeof o.id === 'string' &&
            typeof o.name === 'string' &&
            typeof o.studentCode === 'string' &&
            typeof o.faculty === 'string' &&
            typeof o.entryYear === 'number' &&
            typeof o.currentSemester === 'number' &&
            typeof o.shift === 'string' &&
            typeof o.user === 'object' && o.user !== null
          );
        }
        setStudentData(isStudentData(response.data) ? response.data : null);
        // Fetch auth context to determine first-time password change
        try {
          const meRes = await fetch("/api/auth/me")
          const meJson = await meRes.json()
          if (meJson?.success && meJson?.user?.student?.mustChangePassword) {
            setMustChangePassword(true)
          }
        } catch {
          // Silently ignore; UI will default to normal change flow
        }
      } catch {
        toast({
          title: "Error",
          description: "Failed to load your profile data",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchStudentData();
  }, [toast]);

  const togglePasswordVisibility = (field: keyof typeof showPasswords) => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    // Validate passwords
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters long");
      return;
    }

    try {
      const payload: {
        newPassword: string;
        currentPassword?: string;
      } = {
        newPassword: passwordData.newPassword,
      };

      if (!mustChangePassword) {
        payload.currentPassword = passwordData.currentPassword;
      }

      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${getAuthData().token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to change password");
      }

      toast({
        title: "Success",
        description: "Password changed successfully. Redirecting to your dashboard...",
      });

      // Clear password fields
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      // Log out and redirect to login page
      setTimeout(() => {
        router.push("/student/dashboard");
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

  const getShiftDisplay = (shift: string) => {
    switch (shift) {
      case 'M': return { text: 'Morning', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' };
      case 'A': return { text: 'Afternoon', color: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' };
      case 'E': return { text: 'Evening', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' };
      default: return { text: shift, color: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200' };
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex justify-center items-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-lg text-muted-foreground">Loading your profile...</p>
        </div>
      </div>
    );
  }

  const shiftInfo = studentData?.shift ? getShiftDisplay(studentData.shift) : null;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={() => router.back()}
              className="h-10 w-10 rounded-lg border-2"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                Profile Settings
              </h1>
              <p className="text-muted-foreground mt-1">
                Manage your account settings and preferences
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Personal Information */}
          <Card className="shadow-lg border-0 bg-card">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-xl">Personal Information</CardTitle>
                  <CardDescription>Your personal and academic details</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Full Name
                  </Label>
                  <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                    {studentData?.name}
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <BadgeCheck className="h-4 w-4" />
                    Student Code
                  </Label>
                  <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                    {studentData?.studentCode}
                  </div>
                </div>

                
                
                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    Phone
                  </Label>
                  <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                    {studentData?.user?.phone || "Not provided"}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    Faculty
                  </Label>
                  <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                    {studentData?.faculty}
                  </div>
                </div>

                {(studentData?.currentSemester && studentData.currentSemester >= 8) || studentData?.department ? (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      Department
                    </Label>
                    <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                      {studentData?.department?.name || "Not assigned"}
                    </div>
                  </div>
                ) : null}

                {shiftInfo && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Shift</Label>
                    <Badge className={`px-3 py-2 text-sm font-medium ${shiftInfo.color}`}>
                      {shiftInfo.text}
                    </Badge>
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Current Semester
                  </Label>
                  <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                    Semester {studentData?.currentSemester}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Entry Year
                  </Label>
                  <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                    {studentData?.entryYear}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Account Information */}
          <Card className="shadow-lg border-0 bg-card">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-500/10">
                  <Shield className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <CardTitle className="text-xl">Account Information</CardTitle>
                  <CardDescription>Your account details and status</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 gap-6">
                
                
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Role</Label>
                    <Badge variant="secondary" className="px-3 py-2 text-sm">
                      Student
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Account Status</Label>
                    <div className="flex items-center gap-2">
                      {studentData?.user?.isActive ? (
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 px-3 py-2">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="px-3 py-2">
                          Inactive
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Account Created</Label>
                  <div className="p-3 rounded-lg bg-muted/50 border font-medium">
                    {studentData?.user?.createdAt ? format(new Date(studentData.user.createdAt), "PPP") : "N/A"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Change Password - Full Width */}
          <Card className="shadow-lg border-0 bg-card lg:col-span-2">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-500/10">
                  <Shield className="h-6 w-6 text-orange-600" />
                </div>
                <div>
                  <CardTitle className="text-xl">
                    {mustChangePassword
                      ? "Set Your New Password"
                      : "Change Password"}
                  </CardTitle>
                  <CardDescription>
                    {mustChangePassword
                      ? "Welcome! Please set a new password to continue."
                      : "Update your password securely"}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Current Password */}
                  {!mustChangePassword && (
                    <div className="space-y-3">
                      <Label
                        htmlFor="currentPassword"
                        className="text-sm font-medium"
                      >
                        Current Password
                      </Label>
                      <div className="relative">
                        <Input
                          id="currentPassword"
                          type={showPasswords.current ? "text" : "password"}
                          value={passwordData.currentPassword}
                          onChange={(e) =>
                            setPasswordData({
                              ...passwordData,
                              currentPassword: e.target.value,
                            })
                          }
                          required
                          className="pr-10 h-11"
                          placeholder="Enter current password"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1 h-9 w-9"
                          onClick={() => togglePasswordVisibility("current")}
                        >
                          {showPasswords.current ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* New Password */}
                  <div
                    className={`space-y-3 ${
                      mustChangePassword ? "md:col-span-2" : ""
                    }`}
                  >
                    <Label htmlFor="newPassword" className="text-sm font-medium">
                      New Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showPasswords.new ? "text" : "password"}
                        value={passwordData.newPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                        required
                        className="pr-10 h-11"
                        placeholder="At least 6 characters"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1 h-9 w-9"
                        onClick={() => togglePasswordVisibility('new')}
                      >
                        {showPasswords.new ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Confirm Password */}
                  <div className="space-y-3">
                    <Label htmlFor="confirmPassword" className="text-sm font-medium">
                      Confirm New Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showPasswords.confirm ? "text" : "password"}
                        value={passwordData.confirmPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                        required
                        className="pr-10 h-11"
                        placeholder="Confirm new password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1 h-9 w-9"
                        onClick={() => togglePasswordVisibility('confirm')}
                      >
                        {showPasswords.confirm ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {passwordError && (
                  <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                    <p className="text-destructive text-sm font-medium">{passwordError}</p>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-4">
                  <div className="text-sm text-muted-foreground">
                    <p>• Password must be at least 6 characters long</p>
                    <p>• Use a combination of letters, numbers, and symbols for better security</p>
                  </div>
                  <Button 
                    type="submit" 
                    size="lg"
                    className="bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary transition-all duration-300"
                  >
                    Update Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}