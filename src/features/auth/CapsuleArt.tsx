import lid from '../../assets/capsule-lid.webp';
import body from '../../assets/capsule-body.webp';
import mouth from '../../assets/capsule-mouth.webp';
import './capsule-art.css';

/**
 * 타임캡슐 한 개 = 같은 크기로 겹친 그림 여러 장 (아래→위 순서)
 *   입구(안쪽) → 몸통 → 틈새 빛 → 뚜껑
 * 뚜껑만 따로 움직이면 같은 캡슐이 그대로 열리는 것처럼 보인다 (들썩일 때 빛나는 안쪽이 보임).
 */
export function ClosedCapsuleArt({ className = '' }: { className?: string }) {
  return (
    <div className={`capsule-art ${className}`} aria-hidden="true">
      <img className="capsule-art-mouth" src={mouth} alt="" draggable={false} />
      <img className="capsule-art-body" src={body} alt="" draggable={false} />
      <div className="capsule-art-light" />
      <img className="capsule-art-lid" src={lid} alt="" draggable={false} />
    </div>
  );
}
