using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace NobatMeet.Api.Services
{
    public class FileCleanupService : BackgroundService
    {
        private readonly ILogger<FileCleanupService> _logger;
        private readonly string _tempPath;

        public FileCleanupService(ILogger<FileCleanupService> logger)
        {
            _logger = logger;
            _tempPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "temp_files");
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            // Ensure directory exists
            if (!Directory.Exists(_tempPath))
            {
                Directory.CreateDirectory(_tempPath);
            }

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    _logger.LogInformation("Running File Cleanup Task...");
                    var files = Directory.GetFiles(_tempPath);
                    foreach (var file in files)
                    {
                        var fi = new FileInfo(file);
                        // Delete if older than 1 hour
                        if (fi.CreationTime < DateTime.Now.AddHours(-1))
                        {
                            try
                            {
                                fi.Delete();
                                _logger.LogInformation($"Deleted old file: {fi.Name}");
                            }
                            catch (Exception ex)
                            {
                                _logger.LogError($"Failed to delete file {fi.Name}: {ex.Message}");
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError($"Error in FileCleanupService: {ex.Message}");
                }

                // Check every 10 minutes
                await Task.Delay(TimeSpan.FromMinutes(10), stoppingToken);
            }
        }
    }
}