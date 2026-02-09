using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace NobatPro.Domain.Entities
{
    public class MeetingSession
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(50)]
        public string MeetingCode { get; set; }

        // Host info (Optional because user might be guest or anonymous in some scenarios)
        public int? HostUserId { get; set; }
        public string HostName { get; set; }

        public DateTime StartTime { get; set; } = DateTime.Now;
        public DateTime? EndTime { get; set; }

        public bool IsActive { get; set; } = true;

        // Max concurrent users reached in this session
        public int MaxParticipants { get; set; } = 0;

        // Link to Logs
        public ICollection<MeetingLog> Logs { get; set; }
        
        [ForeignKey("HostUserId")]
        public User HostUser { get; set; }
    }
}