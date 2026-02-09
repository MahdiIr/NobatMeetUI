using System.Collections.Concurrent;

namespace NobatMeet.Api.Models
{
    public class MeetingRoomData
    {
        public string MeetingCode { get; set; }
        public string HostConnectionId { get; set; }
        public bool IsLocked { get; set; } = true;
        
        // Chat Settings
        public bool IsChatDisabled { get; set; } = false;
        public int ChatDelaySeconds { get; set; } = 0; // 0 = No delay

        public ConcurrentDictionary<string, UserConnection> Participants { get; set; } = new();
        public ConcurrentDictionary<string, UserConnection> KnockingUsers { get; set; } = new();
    }

    public class UserConnection
    {
        public string UserId { get; set; }
        public string ConnectionId { get; set; }
        public string Name { get; set; }
        public string AvatarUrl { get; set; }
        
        // Status
        public bool IsMuted { get; set; }
        public bool IsVideoOff { get; set; }
        public bool IsScreenSharing { get; set; }
        public bool IsHandRaised { get; set; }
        
        // Permissions
        public bool CanAudio { get; set; }
        public bool CanVideo { get; set; }
        public bool CanScreenShare { get; set; }
        
        // Roles
        public bool IsAdmin { get; set; }
        public bool IsStealth { get; set; }

        // Spam Control
        public DateTime LastMessageTime { get; set; } = DateTime.MinValue;
    }
}