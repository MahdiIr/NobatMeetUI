using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace NobatPro.Domain.Entities
{
    public class MeetingLog
    {
        [Key]
        public int Id { get; set; }

        public int MeetingSessionId { get; set; }

        [MaxLength(50)]
        public string MeetingCode { get; set; }

        public string UserId { get; set; } // Could be Database ID or ConnectionId
        public string UserName { get; set; }
        
        [MaxLength(50)]
        public string Action { get; set; } // JOIN, LEAVE, KICK, MUTE_ALL, TERMINATE

        public string Details { get; set; } // JSON or text description
        
        public DateTime Timestamp { get; set; } = DateTime.Now;

        [ForeignKey("MeetingSessionId")]
        public MeetingSession MeetingSession { get; set; }
    }
}