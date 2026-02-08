import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import {
  Upload, FileText, Trash2, Edit3, Download, Search,
  File, Presentation, Image, Plus, FolderOpen,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { addCourseMaterial, updateCourseMaterial, deleteCourseMaterial } from "@/store/slices/dataSlice";
import { type CourseMaterial } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const fileIcons: Record<string, React.ElementType> = {
  "application/pdf": FileText,
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": Presentation,
  "application/vnd.ms-powerpoint": Presentation,
  "image/png": Image,
  "image/jpeg": Image,
  default: File,
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
};

// NOTE: This is a demo/mock feature. There is no backend API for course materials yet.
// All data is stored in Redux state only and will be lost on page refresh.
const CourseMaterials = () => {
  const dispatch = useAppDispatch();
  const { courseMaterials } = useAppSelector((s) => s.data);
  const [searchQuery, setSearchQuery] = useState("");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<CourseMaterial | null>(null);
  const [deletingMaterialId, setDeletingMaterialId] = useState<string | null>(null);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCourseCode, setFormCourseCode] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const filtered = courseMaterials.filter(
    (m) =>
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.fileName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const resetForm = () => {
    setFormTitle("");
    setFormDescription("");
    setFormCourseCode("");
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = () => {
    resetForm();
    setUploadDialogOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (!formTitle) setFormTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleSaveUpload = () => {
    if (!selectedFile || !formTitle.trim()) return;
    const reader = new FileReader();
    reader.onload = () => {
      const material: CourseMaterial = {
        id: crypto.randomUUID(),
        title: formTitle.trim(),
        description: formDescription.trim(),
        fileName: selectedFile.name,
        fileType: selectedFile.type || "application/octet-stream",
        fileSize: selectedFile.size,
        fileData: reader.result as string,
        courseCode: formCourseCode.trim() || "General",
        uploadedBy: "instructor-1",
        uploadedAt: new Date().toISOString(),
      };
      dispatch(addCourseMaterial(material));
      setUploadDialogOpen(false);
      resetForm();
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleEdit = (mat: CourseMaterial) => {
    setEditingMaterial(mat);
    setFormTitle(mat.title);
    setFormDescription(mat.description);
    setFormCourseCode(mat.courseCode);
    setEditDialogOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editingMaterial || !formTitle.trim()) return;
    dispatch(updateCourseMaterial({
      ...editingMaterial,
      title: formTitle.trim(),
      description: formDescription.trim(),
      courseCode: formCourseCode.trim() || editingMaterial.courseCode,
    }));
    setEditDialogOpen(false);
    setEditingMaterial(null);
    resetForm();
  };

  const handleDelete = (id: string) => {
    setDeletingMaterialId(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingMaterialId) {
      dispatch(deleteCourseMaterial(deletingMaterialId));
      setDeleteDialogOpen(false);
      setDeletingMaterialId(null);
    }
  };

  const handleDownload = (mat: CourseMaterial) => {
    if (mat.fileData) {
      const link = document.createElement("a");
      link.href = mat.fileData;
      link.download = mat.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      // Generate a placeholder file for mock data
      const blob = new Blob([`This is a placeholder for: ${mat.title}\n\nFile: ${mat.fileName}\nCourse: ${mat.courseCode}\nDescription: ${mat.description}`], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = mat.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  const FileIcon = (type: string) => fileIcons[type] || fileIcons.default;

  return (
    <DashboardLayout>
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-5xl mx-auto">
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Course Materials</h1>
            <p className="text-muted-foreground">{courseMaterials.length} materials uploaded</p>
          </div>
          <Button className="gradient-primary text-primary-foreground border-0" onClick={handleUpload}>
            <Upload className="h-4 w-4 mr-2" /> Upload Material
          </Button>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search materials..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 h-9" />
          </div>
        </motion.div>

        <motion.div variants={fadeInUp} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((mat) => {
            const Icon = FileIcon(mat.fileType);
            return (
              <Card key={mat.id} className="card-premium border-0 group hover:shadow-lg transition-all">
                <CardContent className="p-5">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground text-sm truncate">{mat.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{mat.fileName}</p>
                    </div>
                  </div>
                  {mat.description && (
                    <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{mat.description}</p>
                  )}
                  <div className="flex items-center gap-2 mb-3">
                    <Badge variant="outline" className="text-xs">{mat.courseCode}</Badge>
                    <span className="text-xs text-muted-foreground">{formatFileSize(mat.fileSize)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-4">
                    Uploaded {new Date(mat.uploadedAt).toLocaleDateString()}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => handleDownload(mat)}>
                      <Download className="h-3.5 w-3.5 mr-1" /> Download
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(mat)}>
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(mat.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </motion.div>

        {filtered.length === 0 && (
          <motion.div variants={fadeInUp} className="text-center py-16">
            <FolderOpen className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">No materials found</p>
            <Button variant="outline" className="mt-4" onClick={handleUpload}>
              <Plus className="h-4 w-4 mr-2" /> Upload your first material
            </Button>
          </motion.div>
        )}
      </motion.div>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Course Material</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>File</Label>
              <Input ref={fileInputRef} type="file" onChange={handleFileChange} accept=".pdf,.pptx,.ppt,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.csv" />
              {selectedFile && (
                <p className="text-xs text-muted-foreground">{selectedFile.name} — {formatFileSize(selectedFile.size)}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="Material title..." />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="w-full h-20 px-3 py-2 bg-background border border-input rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Brief description..."
              />
            </div>
            <div className="space-y-2">
              <Label>Course Code</Label>
              <Input value={formCourseCode} onChange={(e) => setFormCourseCode(e.target.value)} placeholder="e.g. CS301" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>Cancel</Button>
            <Button className="gradient-primary text-primary-foreground border-0" onClick={handleSaveUpload} disabled={!selectedFile || !formTitle.trim()}>
              <Upload className="h-4 w-4 mr-2" /> Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Material</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={formTitle} onChange={(e) => setFormTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="w-full h-20 px-3 py-2 bg-background border border-input rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="space-y-2">
              <Label>Course Code</Label>
              <Input value={formCourseCode} onChange={(e) => setFormCourseCode(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button className="gradient-primary text-primary-foreground border-0" onClick={handleSaveEdit} disabled={!formTitle.trim()}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={confirmDelete}
        title="Delete Material"
        description="This material will be permanently deleted. Are you sure?"
      />
    </DashboardLayout>
  );
};

export default CourseMaterials;
