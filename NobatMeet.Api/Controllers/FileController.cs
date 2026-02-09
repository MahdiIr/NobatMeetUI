using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;

namespace NobatMeet.Api.Controllers
{
    [Route("api/files")]
    [ApiController]
    public class FileController : ControllerBase
    {
        private readonly string _tempPath;

        // لیست سفید پسوندهای مجاز (WhiteList)
        private readonly string[] _allowedExtensions = {
            // تصاویر
            ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp",
            // اسناد
            ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".rtf", ".csv",
            // فایل‌های فشرده
            ".zip", ".rar", ".7z", ".tar", ".gz",
            // صوتی و تصویری
            ".mp3", ".wav", ".ogg", ".mp4", ".avi", ".mov", ".mkv", ".webm"
        };

        public FileController()
        {
            _tempPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "temp_files");
            if (!Directory.Exists(_tempPath))
            {
                Directory.CreateDirectory(_tempPath);
            }
        }

        [HttpPost("upload")]
        [Authorize] 
        public async Task<IActionResult> Upload(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file uploaded.");

            // 1. بررسی حجم (20 مگابایت)
            if (file.Length > 20 * 1024 * 1024)
                return BadRequest("File size exceeds 20MB limit.");

            // 2. بررسی امنیتی پسوند فایل
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (string.IsNullOrEmpty(extension) || !_allowedExtensions.Contains(extension))
            {
                return BadRequest("Security Alert: This file type is not allowed.");
            }

            // تولید نام امن (GUID) برای ذخیره در سرور
            var fileId = Guid.NewGuid().ToString();
            var safeFileName = $"{fileId}{extension}";
            var filePath = Path.Combine(_tempPath, safeFileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            return Ok(new 
            { 
                fileId = safeFileName, 
                originalName = Path.GetFileName(file.FileName), // Sanitize original name just in case
                size = file.Length 
            });
        }

        [HttpGet("download/{fileName}")]
        public IActionResult Download(string fileName)
        {
            // جلوگیری از Directory Traversal
            var cleanFileName = Path.GetFileName(fileName);
            var filePath = Path.Combine(_tempPath, cleanFileName);

            if (!System.IO.File.Exists(filePath))
            {
                return NotFound("File expired or not found.");
            }

            var bytes = System.IO.File.ReadAllBytes(filePath);
            
            // استفاده از generic stream برای اجبار به دانلود و جلوگیری از اجرای فایل در مرورگر
            var contentType = "application/octet-stream"; 
            
            // متد File به صورت خودکار هدر Content-Disposition: attachment را تنظیم می‌کند
            return File(bytes, contentType, cleanFileName);
        }
    }
}