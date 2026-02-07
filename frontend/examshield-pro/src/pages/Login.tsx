import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Eye, EyeOff, ChevronRight, GraduationCap, BookOpen, Award, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch";
import { loginThunk } from "@/store/slices/authSlice";
import { type UserRole, testimonials } from "@/data/mockData";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { fadeInUp, staggerContainer, slideInRight } from "@/lib/animations";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginForm = z.infer<typeof loginSchema>;

const roles: { label: string; value: UserRole; description: string; icon: React.ElementType }[] = [
  { label: "Student", value: "student", description: "Take exams & view results", icon: GraduationCap },
  { label: "Instructor", value: "instructor", description: "Create & manage exams", icon: BookOpen },
  { label: "Admin", value: "admin", description: "System administration", icon: Award },
];

const Login = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { isLoading, error } = useAppSelector((s) => s.auth);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>("student");
  const [testimonialIndex, setTestimonialIndex] = useState(0);
  const [rememberMe, setRememberMe] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setTestimonialIndex((i) => (i + 1) % testimonials.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const onSubmit = async (data: LoginForm) => {
    const result = await dispatch(
      loginThunk({
        email: data.email,
        password: data.password,
        role: selectedRole,
      })
    );
    if (loginThunk.fulfilled.match(result)) {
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
      {/* Left Panel — Educational Pattern + Testimonials */}
      <div className="hidden lg:flex lg:w-[55%] relative overflow-hidden flex-col justify-between p-12 bg-secondary">
        {/* Geometric pattern overlay */}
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
          <AnimatePresence mode="wait">
            <motion.div
              key={testimonialIndex}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
              className="max-w-md"
            >
              <blockquote className="text-2xl font-medium text-secondary-foreground/90 mb-6 leading-relaxed">
                &ldquo;{testimonials[testimonialIndex].quote}&rdquo;
              </blockquote>
              <div className="flex items-center gap-3">
                <img
                  src={testimonials[testimonialIndex].avatar}
                  alt={testimonials[testimonialIndex].author}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-secondary-foreground/20"
                />
                <div>
                  <p className="text-secondary-foreground font-semibold">
                    {testimonials[testimonialIndex].author}
                  </p>
                  <p className="text-secondary-foreground/60 text-sm">
                    {testimonials[testimonialIndex].role}
                  </p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex gap-2 relative z-10">
          {testimonials.map((_, i) => (
            <button
              key={i}
              onClick={() => setTestimonialIndex(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === testimonialIndex
                  ? "bg-secondary-foreground w-8"
                  : "bg-secondary-foreground/30 w-2 hover:bg-secondary-foreground/50"
              }`}
              aria-label={`Testimonial ${i + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Right Panel — Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background relative">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="w-full max-w-md"
        >
          {/* Mobile logo */}
          <motion.div variants={fadeInUp} className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center">
              <Shield className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">ExamShield</span>
          </motion.div>

          <motion.h1 variants={fadeInUp} className="text-3xl font-bold mb-2 text-foreground">
            Welcome back
          </motion.h1>
          <motion.p variants={fadeInUp} className="text-muted-foreground mb-8">
            Sign in to continue to your dashboard
          </motion.p>

          {/* Role Selector */}
          <motion.div variants={fadeInUp} className="grid grid-cols-3 gap-2 mb-8">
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
                <role.icon className={`h-5 w-5 mx-auto mb-1 ${selectedRole === role.value ? "text-primary" : "text-muted-foreground"}`} />
                <div className="font-medium text-sm">{role.label}</div>
                <div className="text-[10px] mt-0.5 opacity-70 leading-tight">
                  {role.description}
                </div>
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

          {/* Login Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <motion.div variants={slideInRight}>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@university.edu"
                className="mt-1.5 h-11"
                {...register("email")}
              />
              {errors.email && (
                <motion.p
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-sm text-destructive mt-1.5"
                >
                  {errors.email.message}
                </motion.p>
              )}
            </motion.div>

            <motion.div variants={slideInRight}>
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <button
                  type="button"
                  className="text-sm text-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative mt-1.5">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  className="h-11"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <motion.p
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="text-sm text-destructive mt-1.5"
                >
                  {errors.password.message}
                </motion.p>
              )}
            </motion.div>

            <motion.div variants={fadeInUp} className="flex items-center gap-2">
              <Checkbox
                id="remember"
                checked={rememberMe}
                onCheckedChange={(checked) => setRememberMe(checked as boolean)}
              />
              <Label htmlFor="remember" className="text-sm font-normal">
                Remember me
              </Label>
            </motion.div>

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
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ChevronRight className="ml-1 h-4 w-4" />
                  </>
                )}
              </Button>
            </motion.div>
          </form>

          <motion.p variants={fadeInUp} className="text-center text-sm text-muted-foreground mt-6">
            Don&apos;t have an account?{" "}
            <button type="button" onClick={() => navigate("/register")} className="text-primary hover:underline font-medium">
              Sign up
            </button>
          </motion.p>
        </motion.div>
      </div>
    </div>
  );
};

export default Login;
