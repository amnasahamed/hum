import { MessageCircle, Copy, Share2 } from 'lucide-react';
import { toast } from 'sonner';

function buildShareCopy(event) {
  const url = window.location.href;
  const dateText = new Date(event.start_time).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return `Join me at ${event.title} on Hum — ${dateText}${event.address ? ` • ${event.address}` : ''} ${url}`;
}

export const EventShareActions = ({ event }) => {
  const shareCopy = buildShareCopy(event);

  const copyText = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch (error) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        return copied;
      } catch (fallbackError) {
        return false;
      }
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: event.title,
          text: shareCopy,
          url: window.location.href,
        });
        return;
      }

      const copied = await copyText(shareCopy);
      if (copied) {
        toast.success('Invite copied to clipboard.');
        return;
      }
      toast.error('Sharing is unavailable in this browser.');
    } catch (error) {
      toast.error('Share was cancelled.');
    }
  };

  const handleCopy = async () => {
    const copied = await copyText(window.location.href);
    if (copied) {
      toast.success('Event link copied.');
      return;
    }
    toast.error('Clipboard access is blocked here.');
  };

  const handleWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareCopy)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <section className="space-y-3" data-testid="event-share-actions">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#7C7C7C] mb-1">Share this event</p>
          <p className="text-sm text-[#B1B1B1]" data-testid="event-share-caption">Send the live link to friends in one tap.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          onClick={handleShare}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-medium text-black hover:bg-amber-400 transition-colors"
          data-testid="event-native-share-button"
        >
          <Share2 className="w-4 h-4" /> Share
        </button>
        <button
          onClick={handleWhatsApp}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1F1F1F] px-4 py-3 text-sm text-[#F5F5F5] hover:bg-[#262626] transition-colors"
          data-testid="event-whatsapp-share-button"
        >
          <MessageCircle className="w-4 h-4" /> WhatsApp
        </button>
        <button
          onClick={handleCopy}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1F1F1F] px-4 py-3 text-sm text-[#F5F5F5] hover:bg-[#262626] transition-colors"
          data-testid="event-copy-link-button"
        >
          <Copy className="w-4 h-4" /> Copy Link
        </button>
      </div>
    </section>
  );
};