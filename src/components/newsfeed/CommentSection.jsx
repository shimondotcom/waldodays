import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send } from "lucide-react";
import { formatDistanceToNow, parseISO } from "date-fns";

export default function CommentSection({ locationEventId, currentUser }) {
  const [newComment, setNewComment] = useState('');
  const queryClient = useQueryClient();

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', locationEventId],
    queryFn: () => base44.entities.Comment.filter(
      { location_event_id: locationEventId },
      'created_date'
    ),
  });

  const addCommentMutation = useMutation({
    mutationFn: (data) => base44.entities.Comment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', locationEventId] });
      setNewComment('');
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    
    addCommentMutation.mutate({
      location_event_id: locationEventId,
      text: newComment.trim(),
      author_email: currentUser.email,
      author_name: currentUser.full_name || currentUser.email.split('@')[0],
      author_avatar: currentUser.avatar || '',
    });
  };

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      {/* Comments List */}
      {comments.length > 0 && (
        <div className="space-y-3 mb-4">
          {comments.map((comment) => (
            <div key={comment.id} className="flex gap-2">
              <Avatar className="w-7 h-7">
                <AvatarImage src={comment.author_avatar} />
                <AvatarFallback className="bg-gray-100 text-gray-600 text-xs">
                  {comment.author_name?.charAt(0).toUpperCase() || '?'}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="bg-gray-50 rounded-lg px-3 py-2">
                  <span className="font-medium text-sm text-gray-900">
                    {comment.author_name}
                  </span>
                  <p className="text-sm text-gray-700">{comment.text}</p>
                </div>
                <span className="text-xs text-gray-400 ml-2">
                  {formatDistanceToNow(parseISO(comment.created_date), { addSuffix: true })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Comment Form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Avatar className="w-8 h-8">
          <AvatarImage src={currentUser?.avatar} />
          <AvatarFallback className="bg-gray-100 text-gray-600 text-xs">
            {currentUser?.full_name?.charAt(0).toUpperCase() || '?'}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 flex gap-2">
          <Input
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Write a comment..."
            className="flex-1 h-9"
          />
          <Button 
            type="submit" 
            size="icon"
            disabled={!newComment.trim() || addCommentMutation.isPending}
            className="h-9 w-9 bg-[#E53935] hover:bg-[#D32F2F]"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}