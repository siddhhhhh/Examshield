import { useState } from "react";
import { motion } from "framer-motion";
import {
  Shield, Eye, EyeOff, ChevronRight, GraduationCap, BookOpen,
  Award, User, Mail, Lock, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch";
import { registerThunk } from "@/store/slices/authSlice";
import { type UserRole } from "@/data/mockData";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { fadeInUp, staggerContainer, slideInRight } from "@/lib/animations";
import { useToast } from "@/hooks/use-toast";
import { Controller } from "react-hook-form";
const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    email: z.string().trim().email("Please enter a valid email address").max(255),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
    agreeTerms: z.boolean().refine((v) => v, "You must agree to the terms"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterForm = z.infer<typeof registerSchema>;

const roles: {
  label: string;
  value: UserRole;
  description: string;
  icon: React.ElementType;
}[] = [
  { label: "Student", value: "student", description: "Take exams & view results", icon: GraduationCap },
  { label: "Instructor", value: "instructor", description: "Create & manage exams", icon: BookOpen },
  { label: "Admin", value: "admin", description: "System administration", icon: Award },
];

const Register = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { toast } = useToast();
  const { isLoading, error } = useAppSelector((s) => s.auth);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>("student");

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "", agreeTerms: false },
  });

  const onSubmit = async (data: RegisterForm) => {
    const parts = data.name.trim().split(/\s+/);
    const firstName = parts[0] ?? "";
    const lastName = parts.slice(1).join(" ") ?? "";
    const result = await dispatch(
      registerThunk({
        firstName: firstName || "User",
        lastName: lastName || "Name",
        email: data.email,
        password: data.password,
        role: selectedRole,
      })
    );
    if (registerThunk.fulfilled.match(result)) {
      toast({
        title: "Account created!",
        description: `Welcome to ExamShield, ${result.payload.user.name}. Redirecting to your dashboard…`,
      });
      const role = result.payload.user.role;
      const routes: Record<UserRole, string> = {
        student: "/student/dashboard",
        instructor: "/instructor/dashboard",
        admin: "/admin/dashboard",
      };
      navigate(routes[role]);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-[55%] relative overflow-hidden flex-col justify-between p-12 bg-secondary">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-32 h-32 border-2 border-secondary-foreground/30 rounded-2xl rotate-12" />
          <div className="absolute top-40 right-20 w-24 h-24 border-2 border-secondary-foreground/20 rounded-full" />
          <div className="absolute bottom-32 left-1/3 w-40 h-40 border-2 border-secondary-foreground/20 rounded-3xl -rotate-6" />
          <div className="absolute top-1/2 left-16 w-16 h-16 border-2 border-secondary-foreground/25 rounded-xl rotate-45" />
          <div className="absolute bottom-20 right-12 w-28 h-28 border-2 border-secondary-foreground/15 rounded-full" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 relative z-10"
        >
          <div className="w-10 h-10 rounded-xl bg-secondary-foreground/20 flex items-center justify-center">
            <Shield className="h-5 w-5 text-secondary-foreground" />
          </div>
          <span className="text-2xl font-bold text-secondary-foreground">ExamShield</span>
        </motion.div>

        <div className="flex-1 flex items-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="max-w-md"
          >
            <h2 className="text-3xl font-bold text-secondary-foreground mb-4">
              Join the future of secure examinations
            </h2>
            <p className="text-secondary-foreground/70 text-lg leading-relaxed mb-8">
              Create your account to access tamper-proof exams, real-time proctoring, and blockchain-verified results.
            </p>

            <div className="space-y-4">
              {[
                { icon: Shield, text: "End-to-end encrypted exam sessions" },
                { icon: Lock, text: "AI-powered integrity monitoring" },
                { icon: Award, text: "Blockchain-verified certificates" },
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.1 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-secondary-foreground/10 flex items-center justify-center">
                    <item.icon className="h-4 w-4 text-secondary-foreground" />
                  </div>
                  <span className="text-secondary-foreground/80 text-sm">{item.text}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="text-secondary-foreground/40 text-xs relative z-10"
        >
          Trusted by 1,000+ institutions worldwide
        </motion.p>
      </div>

      {/* Right Panel — Register Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background relative overflow-y-auto">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="w-full max-w-md py-8"
        >
          {/* Mobile logo */}
          <motion.div variants={fadeInUp} className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center">
              <Shield className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">ExamShield</span>
          </motion.div>

          <motion.h1 variants={fadeInUp} className="text-3xl font-bold mb-2 text-foreground">
            Create your account
          </motion.h1>
          <motion.p variants={fadeInUp} className="text-muted-foreground mb-8">
            Get started with ExamShield in seconds
          </motion.p>

          {/* Role Selector */}
          <motion.div variants={fadeInUp} className="grid grid-cols-3 gap-2 mb-6">
            {roles.map((role) => (
              <button
                key={role.value}
                type="button"
                onClick={() => setSelectedRole(role.value)}
                className={`p-3 rounded-xl border-2 text-center transition-all duration-200 ${
                  selectedRole === role.value
                    ? "border-primary bg-primary/5 text-primary shadow-sm"
                    : "border-border hover:border-primary/30 text-muted-foreground"
                }`}
              >
                <role.icon
                  className={`h-5 w-5 mx-auto mb-1 ${
                    selectedRole === role.value ? "text-primary" : "text-muted-foreground"
                  }`}
                />
                <div className="font-medium text-sm">{role.label}</div>
                <div className="text-[10px] mt-0.5 opacity-70 leading-tight">{role.description}</div>
              </button>
            ))}
          </motion.div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm"
            >
              {error}
            </motion.div>
          )}

          {/* Register Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <motion.div variants={slideInRight}>
              <Label htmlFor="name">Full Name</Label>
              <div className="relative mt-1.5">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="name"
                  placeholder="John Doe"
                  className="pl-9 h-11"
                  {...register("name")}
                />
              </div>
              {errors.name && (
                <motion.p initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="text-sm text-destructive mt-1">
                  {errors.name.message}
                </motion.p>
              )}
            </motion.div>

            <motion.div variants={slideInRight}>
              <Label htmlFor="reg-email">Email</Label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reg-email"
                  type="email"
                  placeholder="you@university.edu"
                  className="pl-9 h-11"
                  {...register("email")}
                />
              </div>
              {errors.email && (
                <motion.p initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="text-sm text-destructive mt-1">
                  {errors.email.message}
                </motion.p>
              )}
            </motion.div>

            <motion.div variants={slideInRight}>
              <Label htmlFor="reg-password">Password</Label>
              <div className="relative mt-1.5">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Min. 8 characters"
                  className="pl-9 h-11"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <motion.p initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="text-sm text-destructive mt-1">
                  {errors.password.message}
                </motion.p>
              )}
            </motion.div>

            <motion.div variants={slideInRight}>
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <div className="relative mt-1.5">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="confirm-password"
                  type={showConfirm ? "text" : "password"}
                  placeholder="Re-enter your password"
                  className="pl-9 h-11"
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.confirmPassword && (
                <motion.p initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="text-sm text-destructive mt-1">
                  {errors.confirmPassword.message}
                </motion.p>
              )}
            </motion.div>

            <motion.div variants={fadeInUp} className="flex items-start gap-2 pt-1">
              <Controller name="agreeTerms" control={control} render={({ field }) => (<Checkbox id="terms" checked={field.value} onCheckedChange={field.onChange}/>)}/>
              <Label htmlFor="terms" className="text-sm font-normal leading-snug">
                I agree to the{" "}
                <button type="button" className="text-primary hover:underline">Terms of Service</button>{" "}
                and{" "}
                <button type="button" className="text-primary hover:underline">Privacy Policy</button>
              </Label>
            </motion.div>
            {errors.agreeTerms && (
              <p className="text-sm text-destructive">{errors.agreeTerms.message}</p>
            )}

            <motion.div variants={fadeInUp}>
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full gradient-primary text-primary-foreground border-0 h-11 shadow-lg shadow-primary/20"
                size="lg"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  <>
                    Create Account
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </>
                )}
              </Button>
            </motion.div>
          </form>

          <motion.p variants={fadeInUp} className="text-center text-sm text-muted-foreground mt-6">
            Already have an account?{" "}
            <button type="button" onClick={() => navigate("/login")} className="text-primary hover:underline font-medium">
              Sign in
            </button>
          </motion.p>
        </motion.div>
      </div>
    </div>
  );
};

export default Register;
