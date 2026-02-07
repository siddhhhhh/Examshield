import dotenv from "dotenv"
import { connectDB } from "./db/db.js"
import app from "./app.js"

dotenv.config();

connectDB()
.then(()=>{
    app.listen(process.env.PORT || 8000,()=>{
        console.log(`🚀 Server running on port ${process.env.PORT || 8000}`);
    })
})
.catch((err)=>{
    console.log("❌ Database connection failed:", err);
    process.exit(1);
})
