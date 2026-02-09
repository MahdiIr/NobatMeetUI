using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using NobatMeet.Api.Models;
using NobatPro.Domain.Entities;
using NobatPro.Infrastructure.Persistence; 
using System.Collections.Concurrent;
using System.Security.Claims;

namespace NobatMeet.Api.Hubs
{
    public class MeetingHub : Hub
    {
        private static readonly ConcurrentDictionary<string, MeetingRoomData> _rooms = new();
        private static readonly ConcurrentDictionary<string, string> _connectionRoomMap = new();
        private readonly NobatProContext _dbContext;

        public MeetingHub(NobatProContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task JoinMeeting(string meetingCode, string name, string clientProvidedUserId, string avatarUrl, bool requestStealth = false)
        {
            var connectionId = Context.ConnectionId;
            var userPrincipal = Context.User;
            bool isAuthenticated = userPrincipal?.Identity?.IsAuthenticated ?? false;
            
            string realUserId = clientProvidedUserId;
            bool isAdmin = false;
            int? dbUserId = null;

            if (isAuthenticated)
            {
                var tokenUserId = userPrincipal.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                if (!string.IsNullOrEmpty(tokenUserId))
                {
                    realUserId = tokenUserId;
                    if(int.TryParse(tokenUserId, out int uid)) dbUserId = uid;
                }

                var roleClaim = userPrincipal.FindFirst(ClaimTypes.Role)?.Value;
                // Check for "Admin" role or Role ID "0" (Admin in enum)
                if (roleClaim == "Admin" || roleClaim == "0") isAdmin = true;
            }
            else
            {
                isAdmin = false;
                if (!realUserId.StartsWith("guest-")) realUserId = $"guest-{Guid.NewGuid().ToString().Substring(0, 8)}";
            }

            bool isStealth = isAdmin && requestStealth;

            var room = _rooms.GetOrAdd(meetingCode, new MeetingRoomData
            {
                MeetingCode = meetingCode,
                HostConnectionId = connectionId,
                IsLocked = true 
            });

            if (!isStealth) await EnsureSessionInDb(meetingCode, dbUserId, name);

            var userConn = new UserConnection
            {
                UserId = realUserId,
                Name = name,
                ConnectionId = connectionId,
                AvatarUrl = avatarUrl,
                IsMuted = false,
                IsVideoOff = false,
                IsStealth = isStealth,
                IsAdmin = isAdmin,
                CanAudio = true,
                CanVideo = true,
                CanScreenShare = true
            };

            bool isHost = room.HostConnectionId == connectionId;
            if (!isHost && dbUserId.HasValue)
            {
                 var session = await _dbContext.MeetingSessions
                        .OrderByDescending(s => s.Id)
                        .FirstOrDefaultAsync(s => s.MeetingCode == meetingCode && s.IsActive);
                 
                 if (session != null && session.HostUserId == dbUserId)
                 {
                     isHost = true;
                     room.HostConnectionId = connectionId; 
                 }
            }

            if (isHost || isStealth || !room.IsLocked)
            {
                await AddUserToRoom(room, userConn);
                if(!isStealth) await LogToDb(meetingCode, realUserId, name, "JOIN", "User joined the meeting");
            }
            else
            {
                if (room.KnockingUsers.TryAdd(connectionId, userConn))
                {
                    _connectionRoomMap.TryAdd(connectionId, meetingCode);
                    await Clients.Caller.SendAsync("WaitingForApproval");
                    await Clients.Client(room.HostConnectionId).SendAsync("UserKnocking", new { connectionId = userConn.ConnectionId, name = userConn.Name, avatarUrl = userConn.AvatarUrl });
                }
            }
        }

        private async Task EnsureSessionInDb(string code, int? hostId, string hostName)
        {
            try
            {
                var session = await _dbContext.MeetingSessions.OrderByDescending(s => s.Id).FirstOrDefaultAsync(s => s.MeetingCode == code && s.IsActive);
                if (session == null)
                {
                    session = new MeetingSession { MeetingCode = code, HostUserId = hostId, HostName = hostName, StartTime = DateTime.Now, IsActive = true, MaxParticipants = 1 };
                    _dbContext.MeetingSessions.Add(session);
                    await _dbContext.SaveChangesAsync();
                }
            }
            catch (Exception ex) { Console.WriteLine($"DB Error: {ex.Message}"); }
        }

        private async Task LogToDb(string code, string userId, string userName, string action, string details)
        {
            try 
            {
                var session = await _dbContext.MeetingSessions.OrderByDescending(s => s.Id).FirstOrDefaultAsync(s => s.MeetingCode == code && s.IsActive);
                if(session != null)
                {
                    if (action == "JOIN" && _rooms.TryGetValue(code, out var room))
                    {
                        if (room.Participants.Count > session.MaxParticipants) session.MaxParticipants = room.Participants.Count;
                    }
                    _dbContext.MeetingLogs.Add(new MeetingLog { MeetingSessionId = session.Id, MeetingCode = code, UserId = userId, UserName = userName, Action = action, Details = details, Timestamp = DateTime.Now });
                    await _dbContext.SaveChangesAsync();
                }
            }
            catch (Exception ex) { Console.WriteLine($"DB Log Error: {ex.Message}"); }
        }

        private async Task AddUserToRoom(MeetingRoomData room, UserConnection user)
        {
            room.KnockingUsers.TryRemove(user.ConnectionId, out _);
            room.Participants.TryAdd(user.ConnectionId, user);
            _connectionRoomMap.TryAdd(user.ConnectionId, room.MeetingCode);
            await Groups.AddToGroupAsync(user.ConnectionId, room.MeetingCode);
            
            // Send Initial Room State including Chat Settings
            await Clients.Client(user.ConnectionId).SendAsync("RoomState", new { 
                isLocked = room.IsLocked, 
                isHost = room.HostConnectionId == user.ConnectionId, 
                chatSettings = new { isChatDisabled = room.IsChatDisabled, chatDelay = room.ChatDelaySeconds },
                participants = room.Participants.Values.Where(p => p.ConnectionId != user.ConnectionId && !p.IsStealth).Select(p => new { connectionId = p.ConnectionId, name = p.Name, avatarUrl = p.AvatarUrl, isMuted = p.IsMuted, isVideoOff = p.IsVideoOff, isScreenSharing = p.IsScreenSharing, isHandRaised = p.IsHandRaised, canAudio = p.CanAudio, canVideo = p.CanVideo, canScreenShare = p.CanScreenShare, isAdmin = p.IsAdmin }).ToList() 
            });
            
            if (!user.IsStealth) await Clients.GroupExcept(room.MeetingCode, new[] { user.ConnectionId }).SendAsync("UserJoined", new { connectionId = user.ConnectionId, name = user.Name, avatarUrl = user.AvatarUrl, isMuted = user.IsMuted, isVideoOff = user.IsVideoOff, isScreenSharing = user.IsScreenSharing, isHandRaised = user.IsHandRaised, canAudio = user.CanAudio, canVideo = user.CanVideo, canScreenShare = user.CanScreenShare, isAdmin = user.IsAdmin });
        }

        public async Task UpdateUserPermissions(string targetConnectionId, bool canAudio, bool canVideo, bool canScreenShare)
        {
            if (TryGetRoom(out var code, out var room) && room.Participants.TryGetValue(Context.ConnectionId, out var requester) && (room.HostConnectionId == requester.ConnectionId || requester.IsAdmin))
            {
                if (room.Participants.TryGetValue(targetConnectionId, out var targetUser))
                {
                    targetUser.CanAudio = canAudio; targetUser.CanVideo = canVideo; targetUser.CanScreenShare = canScreenShare;
                    if (!canAudio) targetUser.IsMuted = true; if (!canVideo) targetUser.IsVideoOff = true; if (!canScreenShare) targetUser.IsScreenSharing = false;
                    await Clients.Group(code).SendAsync("PermissionsUpdated", new { userId = targetConnectionId, canAudio, canVideo, canScreenShare });
                    await Clients.Group(code).SendAsync("UserStatusUpdated", new { userId = targetConnectionId, isMuted = targetUser.IsMuted, isVideoOff = targetUser.IsVideoOff, isScreenSharing = targetUser.IsScreenSharing, isHandRaised = targetUser.IsHandRaised });
                }
            }
        }

        // --- NEW: Meeting Settings (Chat, Delay, etc.) ---
        public async Task UpdateMeetingSettings(bool isChatDisabled, int chatDelaySeconds)
        {
            if (IsHostOrAdmin(out var room))
            {
                room.IsChatDisabled = isChatDisabled;
                room.ChatDelaySeconds = chatDelaySeconds;
                
                await Clients.Group(room.MeetingCode).SendAsync("MeetingSettingsUpdated", new { isChatDisabled, chatDelay = chatDelaySeconds });
            }
        }

        public async Task RespondToKnock(string targetConnectionId, bool allowed)
        {
            if (IsHostOrAdmin(out var room)) { if (room.KnockingUsers.TryRemove(targetConnectionId, out var user)) { if (allowed) await AddUserToRoom(room, user); else { await Clients.Client(targetConnectionId).SendAsync("AccessDenied"); _connectionRoomMap.TryRemove(targetConnectionId, out _); } } }
        }

        public async Task SendSignal(string targetConnectionId, string type, string payload)
        {
            if (_connectionRoomMap.TryGetValue(targetConnectionId, out var targetRoom) && _connectionRoomMap.TryGetValue(Context.ConnectionId, out var myRoom) && targetRoom == myRoom)
            {
                await Clients.Client(targetConnectionId).SendAsync("ReceiveSignal", new { senderId = Context.ConnectionId, type, payload });
            }
        }

        public async Task SendMessage(string message)
        {
            if (TryGetRoom(out var code, out var room) && room.Participants.TryGetValue(Context.ConnectionId, out var user))
            {
                bool isPrivileged = user.IsAdmin || room.HostConnectionId == user.ConnectionId;

                // 1. Check if chat is disabled globally
                if (room.IsChatDisabled && !isPrivileged)
                {
                    await Clients.Caller.SendAsync("ReceiveSystemMessage", "Chat is currently disabled by the host.");
                    return;
                }

                // 2. Check for Chat Delay (Slow Mode)
                if (room.ChatDelaySeconds > 0 && !isPrivileged)
                {
                    var timeSinceLast = DateTime.Now - user.LastMessageTime;
                    if (timeSinceLast.TotalSeconds < room.ChatDelaySeconds)
                    {
                        var waitTime = Math.Ceiling(room.ChatDelaySeconds - timeSinceLast.TotalSeconds);
                        await Clients.Caller.SendAsync("ReceiveSystemMessage", $"Slow mode active. Please wait {waitTime}s.");
                        return;
                    }
                }

                // Update Last Message Time
                user.LastMessageTime = DateTime.Now;

                await Clients.Group(code).SendAsync("ReceiveMessage", new
                {
                    sender = user.IsStealth ? "Admin (Ghost)" : user.Name,
                    text = message,
                    type = "text",
                    time = DateTime.Now.ToString("HH:mm"),
                    senderId = Context.ConnectionId
                });
            }
        }

        // --- NEW: Captions Support ---
        public async Task SendCaption(string text)
        {
            if (TryGetRoom(out var code, out var room) && room.Participants.TryGetValue(Context.ConnectionId, out var user))
            {
                if (user.IsMuted) return; // Verify user is not muted before accepting captions

                await Clients.Group(code).SendAsync("ReceiveCaption", new
                {
                    senderId = Context.ConnectionId,
                    senderName = user.IsStealth ? "Admin" : user.Name,
                    avatarUrl = user.AvatarUrl,
                    text = text,
                    timestamp = DateTime.Now
                });
            }
        }

        public async Task ShareFile(string fileId, string fileName, long fileSize)
        {
            if (TryGetRoom(out var code, out var room) && room.Participants.TryGetValue(Context.ConnectionId, out var user))
            {
                bool isPrivileged = user.IsAdmin || room.HostConnectionId == user.ConnectionId;
                 // 1. Check if chat is disabled
                if (room.IsChatDisabled && !isPrivileged) {
                     await Clients.Caller.SendAsync("ReceiveSystemMessage", "File sharing is disabled.");
                     return;
                }
                
                await Clients.Group(code).SendAsync("ReceiveMessage", new
                {
                    sender = user.IsStealth ? "Admin (Ghost)" : user.Name,
                    text = fileName, 
                    type = "file",
                    fileData = new { fileId, fileName, fileSize },
                    time = DateTime.Now.ToString("HH:mm"),
                    senderId = Context.ConnectionId
                });
            }
        }

        public async Task UpdateUserStatus(bool isMuted, bool isVideoOff, bool isScreenSharing, bool isHandRaised)
        {
            if (TryGetRoom(out var code, out var room) && room.Participants.TryGetValue(Context.ConnectionId, out var user))
            {
                user.IsMuted = isMuted; user.IsVideoOff = isVideoOff; user.IsScreenSharing = isScreenSharing; user.IsHandRaised = isHandRaised;
                if (!user.IsStealth) await Clients.Group(code).SendAsync("UserStatusUpdated", new { userId = Context.ConnectionId, isMuted, isVideoOff, isScreenSharing, isHandRaised });
            }
        }

        public async Task ToggleMeetingLock(bool isLocked)
        {
            if (IsHostOrAdmin(out var room)) { room.IsLocked = isLocked; await Clients.Group(room.MeetingCode).SendAsync("MeetingLockStatusChanged", isLocked); }
        }

        public async Task KickUser(string targetConnectionId)
        {
            if (IsHostOrAdmin(out var room)) await Clients.Client(targetConnectionId).SendAsync("Kicked");
        }

        public async Task TerminateMeeting(string meetingCode)
        {
             if (TryGetRoom(out var code, out var room) && room.Participants.TryGetValue(Context.ConnectionId, out var user))
             {
                 if(user.IsAdmin || room.HostConnectionId == Context.ConnectionId) { await Clients.Group(meetingCode).SendAsync("MeetingTerminated"); _rooms.TryRemove(meetingCode, out _); await CloseSessionInDb(meetingCode, "TERMINATED"); }
             }
        }

        public async Task MuteAll()
        {
            if (IsHostOrAdmin(out var room)) await Clients.OthersInGroup(room.MeetingCode).SendAsync("MutedByHost");
        }

        private async Task CloseSessionInDb(string code, string reason)
        {
            try { var session = await _dbContext.MeetingSessions.OrderByDescending(s => s.Id).FirstOrDefaultAsync(s => s.MeetingCode == code && s.IsActive); if (session != null) { session.IsActive = false; session.EndTime = DateTime.Now; await _dbContext.SaveChangesAsync(); } } catch(Exception) { }
        }

        private bool IsHostOrAdmin(out MeetingRoomData room)
        {
            if (TryGetRoom(out _, out room)) { var user = room.Participants[Context.ConnectionId]; return room.HostConnectionId == Context.ConnectionId || user.IsAdmin; }
            return false;
        }

        private bool TryGetRoom(out string code, out MeetingRoomData room)
        {
            room = null;
            if (_connectionRoomMap.TryGetValue(Context.ConnectionId, out code)) return _rooms.TryGetValue(code, out room);
            code = null; return false;
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            if (_connectionRoomMap.TryRemove(Context.ConnectionId, out var code))
            {
                if (_rooms.TryGetValue(code, out var room))
                {
                    room.KnockingUsers.TryRemove(Context.ConnectionId, out _);
                    if (room.Participants.TryRemove(Context.ConnectionId, out var user))
                    {
                        await Groups.RemoveFromGroupAsync(Context.ConnectionId, code);
                        if (!user.IsStealth) await Clients.Group(code).SendAsync("UserLeft", Context.ConnectionId);
                        if (room.HostConnectionId == Context.ConnectionId && !room.Participants.IsEmpty) { var newHost = room.Participants.Values.FirstOrDefault(p => !p.IsStealth); if (newHost != null) { room.HostConnectionId = newHost.ConnectionId; await Clients.Client(newHost.ConnectionId).SendAsync("YouAreHost"); } }
                    }
                    if (room.Participants.IsEmpty && room.KnockingUsers.IsEmpty) { _rooms.TryRemove(code, out _); await CloseSessionInDb(code, "ROOM_EMPTY"); }
                }
            }
            await base.OnDisconnectedAsync(exception);
        }
    }
}