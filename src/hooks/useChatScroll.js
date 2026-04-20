import { useCallback, useEffect, useRef, useState } from "react";

export const useChatScroll = (behaviorConfig, isOpen) => {
  const scrollRef = useRef(null);
  const [isScrollLocked, setIsScrollLocked] = useState(false);

  const scrollToBottom = useCallback(
    (options = {}) => {
      if (!scrollRef.current) return;
      const behavior =
        options.behavior || (behaviorConfig.smoothScroll ? "smooth" : "auto");
      const offset = options.offset ?? 50;
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight + offset,
        behavior,
      });
    },
    [behaviorConfig.smoothScroll],
  );

  const autoScrollIfAllowed = useCallback(
    (behavior = "smooth", offset = 50, options = {}) => {
      if (!behaviorConfig.autoScroll) return;
      if (!options.force && isScrollLocked) return;
      scrollToBottom({ behavior, offset });
    },
    [behaviorConfig.autoScroll, isScrollLocked, scrollToBottom],
  );

  useEffect(() => {
    if (!isOpen) return;
    const node = scrollRef.current;
    if (!node) return;

    const threshold = 24;
    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = node;
      const isNearBottom =
        scrollHeight - (scrollTop + clientHeight) <= threshold;
      setIsScrollLocked(!isNearBottom);
    };

    node.addEventListener("scroll", handleScroll);
    handleScroll();
    return () => {
      node.removeEventListener("scroll", handleScroll);
    };
  }, [isOpen]);

  return {
    scrollRef,
    isScrollLocked,
    setIsScrollLocked,
    scrollToBottom,
    autoScrollIfAllowed,
  };
};
