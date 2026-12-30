
import React, { useState, useRef, useEffect } from 'react';

interface AnimatedTextProps {
  text: string;
  maxLength?: number;
}

const AnimatedText = ({ text, maxLength = 60 }: AnimatedTextProps) => {
  const textRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [timeoutId, setTimeoutId] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const textElement = textRef.current;
    if (container && textElement) {
      setIsOverflowing(textElement.scrollHeight > container.clientHeight);
    }
  }, [text]);

  const handleMouseEnter = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      setTimeoutId(null);
    }
    
    if (textRef.current && isOverflowing) {
      textRef.current.style.transform = `translateY(-${textRef.current.scrollHeight - (containerRef.current?.clientHeight || 0)}px)`;
      textRef.current.style.transition = 'transform 6s ease-out';
    }
  };

  const handleMouseLeave = () => {
    const newTimeoutId = setTimeout(() => {
      if (textRef.current) {
        textRef.current.style.transform = 'translateY(0)';
        textRef.current.style.transition = 'transform 4s ease-in';
      }
    }, 2000);
    setTimeoutId(newTimeoutId);
  };

  useEffect(() => {
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [timeoutId]);

  return (
    <div 
      ref={containerRef}
      className="relative overflow-hidden h-12"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        ref={textRef}
        className="text-sm text-muted-foreground leading-6"
      >
        {text}
      </div>
      {isOverflowing && (
        <div className="absolute bottom-0 left-0 right-0 h-3 bg-gradient-to-t from-white dark:from-surface to-transparent pointer-events-none" />
      )}
    </div>
  );
};

export default AnimatedText;
