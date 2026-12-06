import { useMemo } from 'react';
import { useAppDispatch } from '../store';
import { setPagerScrollEnabled } from '../store/hardwareSlice';

/**
 * Props para una lista horizontal (chips, carruseles) que vive dentro del paginador de pestañas, que también es
 * horizontal. En Android el paginador se queda con el gesto y la lista no se desliza (o cambia de pestaña). Mientras
 * el dedo está sobre la lista se desactiva el deslizamiento del paginador y se reactiva al soltar.
 */
export const usePagerLockProps = () => {
  const dispatch = useAppDispatch();
  return useMemo(() => {
    const lock = () => {
      dispatch(setPagerScrollEnabled(false));
    };
    const unlock = () => {
      dispatch(setPagerScrollEnabled(true));
    };
    return {
      nestedScrollEnabled: true,
      directionalLockEnabled: true,
      onTouchStart: lock,
      onTouchEnd: unlock,
      onTouchCancel: unlock,
      onScrollBeginDrag: lock,
      onScrollEndDrag: unlock,
      onMomentumScrollEnd: unlock,
    };
  }, [dispatch]);
};
