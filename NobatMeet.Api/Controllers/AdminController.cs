using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NobatPro.Domain.Entities;
using NobatPro.Domain.Enums; // Required for UserRole enum
using NobatPro.Infrastructure.Persistence; 
using System;
using System.Linq;
using System.Threading.Tasks;

namespace NobatMeet.Api.Controllers
{
    [Route("api/admin")]
    [ApiController]
    [Authorize(Roles = "Admin,0")] 
    public class AdminController : ControllerBase
    {
        private readonly NobatProContext _context;

        public AdminController(NobatProContext context)
        {
            _context = context;
        }

        // --- Stats & Meetings (Existing) ---

        [HttpGet("stats")]
        public async Task<IActionResult> GetStats()
        {
            var today = DateTime.Today;
            var totalUsers = await _context.Users.CountAsync();
            var activeMeetings = await _context.MeetingSessions.CountAsync(m => m.IsActive);
            var meetingsToday = await _context.MeetingSessions.CountAsync(m => m.StartTime >= today);
            var serverLoad = new Random().Next(10, 45);

            return Ok(new
            {
                totalUsers,
                activeMeetings,
                totalMeetingsToday = meetingsToday,
                serverLoad
            });
        }

        [HttpGet("meetings")]
        public async Task<IActionResult> GetActiveMeetings()
        {
            var meetings = await _context.MeetingSessions
                .Where(m => m.IsActive)
                .Select(m => new
                {
                    code = m.MeetingCode,
                    hostName = m.HostName ?? "Unknown",
                    participantCount = m.MaxParticipants,
                    startTime = m.StartTime,
                    status = "Active"
                })
                .OrderByDescending(m => m.StartTime)
                .ToListAsync();

            return Ok(meetings);
        }

        [HttpPost("terminate/{code}")]
        public async Task<IActionResult> TerminateMeeting(string code)
        {
            var session = await _context.MeetingSessions.FirstOrDefaultAsync(m => m.MeetingCode == code && m.IsActive);
            if (session != null)
            {
                session.IsActive = false;
                session.EndTime = DateTime.Now;
                
                _context.MeetingLogs.Add(new MeetingLog
                {
                    MeetingSessionId = session.Id,
                    MeetingCode = code,
                    Action = "TERMINATE_API",
                    UserName = User.Identity?.Name ?? "AdminAPI",
                    UserId = "Admin",
                    Details = "Meeting terminated via Admin Dashboard API",
                    Timestamp = DateTime.Now
                });

                await _context.SaveChangesAsync();
            }
            return Ok();
        }

        // --- User Management (New) ---

        [HttpGet("users")]
        public async Task<IActionResult> GetUsers()
        {
            // Projection to avoid sending password hashes
            var users = await _context.Users
                .Select(u => new 
                {
                    u.Id,
                    u.FullName,
                    u.PhoneNumber,
                    u.Role,
                    u.IsActive,
                    u.CreatedAt
                    // Add SubscriptionTier if present in your User entity
                })
                .OrderByDescending(u => u.Id)
                .ToListAsync();

            return Ok(users);
        }

        [HttpPut("users/{id}/status")]
        public async Task<IActionResult> ToggleUserStatus(int id)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound();

            // Prevent Admin from banning themselves (assuming ID 1 or current user check)
            // Ideally check vs current User.Identity, simplistic check here:
            if (user.Role == UserRole.Admin && user.Id == 1) 
                return BadRequest("Cannot deactivate the Super Admin.");

            user.IsActive = !user.IsActive;
            await _context.SaveChangesAsync();
            
            return Ok(new { isActive = user.IsActive });
        }

        [HttpPut("users/{id}/role")]
        public async Task<IActionResult> ChangeUserRole(int id, [FromBody] int newRole)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound();

            if (!Enum.IsDefined(typeof(UserRole), newRole))
                return BadRequest("Invalid Role ID");

            user.Role = (UserRole)newRole;
            await _context.SaveChangesAsync();

            return Ok(new { role = user.Role });
        }

        [HttpDelete("users/{id}")]
        public async Task<IActionResult> DeleteUser(int id)
        {
            var user = await _context.Users.FindAsync(id);
            if (user == null) return NotFound();
            
            if (user.Role == UserRole.Admin) 
                return BadRequest("Cannot delete an Admin user.");

            _context.Users.Remove(user);
            await _context.SaveChangesAsync();

            return Ok();
        }
    }
}