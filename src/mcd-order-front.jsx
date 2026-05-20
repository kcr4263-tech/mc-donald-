import React, { useState, useEffect } from "react";

// ==========================================
// 設定・モック切り替え
// ==========================================
const useMock = true; // バックエンド未接続時は true、AWS等と接続時は false に変更
const itemsPerPage = 3; // 1ページあたりの表示件数

// ==========================================
// メニューデータ設定（自由に変更・追加可能）
// ==========================================
const menus = [
  {
    id: 1,
    name: "ハンバーガー",
    price: 200,
    image: "/images/image01.png",
    description: "定番のハンバーガー"
  },
  {
    id: 2,
    name: "チーズバーガー",
    price: 250,
    image: "/images/image02.png",
    description: "チーズ入りの人気メニュー"
  },
  {
    id: 3,
    name: "ダブルバーガー",
    price: 350,
    image: "/images/image03.png",
    description: "ボリューム満点のバーガー"
  },
  {
    id: 4,
    name: "ポテト",
    price: 180,
    image: "/images/image04.png",
    description: "サイドメニュー"
  },
  {
    id: 5,
    name: "コーラ",
    price: 150,
    image: "/images/image05.png",
    description: "ドリンク"
  }
];

export default function McdOrderFront() {
  // 画面状態管理: 0:初期設定, 1:メニュー選択, 2:注文確認, 3:注文完了, 4:エラー
  const [screen, setScreen] = useState(0);

  // 初期設定画面用
  const [serverUrl, setServerUrl] = useState("http://localhost:8080");
  const [terminalNo, setTerminalNo] = useState("25s99-1");

  // メニュー選択画面用
  const [selectedItems, setSelectedItems] = useState({}); // { id: quantity }
  const [currentPage, setCurrentPage] = useState(1);
  const [imageErrors, setImageErrors] = useState({}); // { id: true }

  // レスポンス・エラーメッセージ保持用
  const [errorMessage, setErrorMessage] = useState("");
  const [orderResult, setOrderResult] = useState({ orderNo: "", totalAmount: 0, message: "" });

  // 画面切り替え時に最上部へスクロール
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  // ------------------------------------------
  // (0) 初期設定画面の処理
  // ------------------------------------------
  const handleSaveSettings = (e) => {
    e.preventDefault();

    if (!serverUrl.trim()) {
      setErrorMessage("接続先IPアドレスが未入力です。");
      setScreen(4);
      return;
    }
    if (!terminalNo.trim()) {
      setErrorMessage("端末番号が未入力です。");
      setScreen(4);
      return;
    }
    if (!serverUrl.startsWith("http://") && !serverUrl.startsWith("https://")) {
      setErrorMessage("接続先IPアドレスは http:// または https:// から始めてください。");
      setScreen(4);
      return;
    }

    localStorage.setItem("serverUrl", serverUrl);
    localStorage.setItem("terminalNo", terminalNo);
    setScreen(1); // メニュー選択画面へ
  };

  // ------------------------------------------
  // (1) メニュー選択画面の処理
  // ------------------------------------------
  const handleSelectItem = (id) => {
    setSelectedItems((prev) => ({ ...prev, [id]: 1 }));
  };

  const handleUpdateQuantity = (id, delta) => {
    const currentQty = selectedItems[id] || 0;
    const newQty = currentQty + delta;
    if (newQty >= 1 && newQty <= 5) {
      setSelectedItems((prev) => ({ ...prev, [id]: newQty }));
    }
  };

  const handleRemoveItem = (id) => {
    setSelectedItems((prev) => {
      const updated = { ...prev };
      delete updated[id];
      return updated;
    });
  };

  const handleGoToConfirm = () => {
    if (Object.keys(selectedItems).length === 0) {
      setErrorMessage("メニューが1つも選択されていません。");
      setScreen(4);
      return;
    }
    setScreen(2); // 注文確認画面へ
  };

  // ページネーション計算
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentMenus = menus.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(menus.length / itemsPerPage);

  // ------------------------------------------
  // (2) 注文確認画面の処理（注文確定・API送信）
  // ------------------------------------------
  const calculateTotal = () => {
    return Object.entries(selectedItems).reduce((sum, [id, qty]) => {
      const item = menus.find((m) => m.id === parseInt(id));
      return sum + (item ? item.price * qty : 0);
    }, 0);
  };

  const handleOrderSubmit = async () => {
    const storedTerminalNo = localStorage.getItem("terminalNo") || terminalNo;
    const storedServerUrl = localStorage.getItem("serverUrl") || serverUrl;
    const totalAmount = calculateTotal();

    // 送信JSONデータの作成
    const orderItems = Object.entries(selectedItems).map(([id, qty]) => {
      const item = menus.find((m) => m.id === parseInt(id));
      return {
        menuName: item.name,
        unitPrice: item.price,
        quantity: qty
      };
    });

    const orderData = {
      terminalNo: storedTerminalNo,
      messageType: "ORDER_CONFIRM",
      totalAmount: totalAmount,
      items: orderItems
    };

    // URLの二重スラッシュ防止対策
    const baseUrl = storedServerUrl.replace(/\/$/, "");
    const apiUrl = `${baseUrl}/api/orders`;

    if (useMock) {
      // --- モックモードの処理 ---
      console.log("===== Mock API送信開始 =====");
      console.log("送信先URL", apiUrl);
      console.log("HTTPメソッド", "POST");
      console.log("送信JSON\n", JSON.stringify(orderData, null, 2));
      console.log("===== Mock API送信終了 =====");

      // 固定の成功レスポンスをシミュレート
      setOrderResult({
        orderNo: "0424-001",
        totalAmount: orderData.totalAmount,
        message: "注文を受け付けました"
      });
      setScreen(3); // 注文完了画面へ
    } else {
      // --- 通常のAPI通信モード ---
      try {
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(orderData)
        });

        if (!response.ok) {
          throw new Error("サーバーとの通信に失敗しました。");
        }

        const data = await response.json();
        if (data.result === "OK") {
          setOrderResult({
            orderNo: data.orderNo,
            totalAmount: data.totalAmount,
            message: data.message
          });
          setScreen(3);
        } else {
          setErrorMessage(data.message || "バックエンドからエラーが返されました。");
          setScreen(4);
        }
      } catch (error) {
        setErrorMessage(error.message || "API通信に失敗しました。");
        setScreen(4);
      }
    }
  };

  // ==========================================
  // 各画面のレンダリング
  // ==========================================
  return (
    <div style={styles.container}>
      <h1 style={styles.mainTitle}>〇〇ハンバーガー屋さん</h1>
      <hr style={styles.hr} />

      {/* (0) 初期設定画面 */}
      {screen === 0 && (
        <div>
          <h2>【初期設定】</h2>
          <div style={styles.formGroup}>
            <label style={styles.label}>接続先IPアドレス：</label>
            <input
              type="text"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              style={styles.input}
            />
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>端末番号：</label>
            <input
              type="text"
              value={terminalNo}
              onChange={(e) => setTerminalNo(e.target.value)}
              style={styles.input}
            />
          </div>
          <button onClick={handleSaveSettings} style={styles.buttonSuccess}>
            設定する
          </button>
        </div>
      )}

      {/* (1) メニュー選択画面 */}
      {screen === 1 && (
        <div>
          <h2>【メニュー選択】</h2>
          <div style={styles.cardContainer}>
            {currentMenus.map((item) => {
              const isSelected = selectedItems[item.id] !== undefined;
              const quantity = selectedItems[item.id] || 0;
              const subtotal = item.price * quantity;

              return (
                <div key={item.id} style={styles.card}>
                  {imageErrors[item.id] ? (
                    <div style={styles.noImage}>画像なし</div>
                  ) : (
                    <img
                      src={item.image}
                      alt={item.name}
                      style={styles.image}
                      onError={() => setImageErrors((prev) => ({ ...prev, [item.id]: true }))}
                    />
                  )}
                  <h3 style={styles.itemName}>{item.name}</h3>
                  <p style={styles.itemDescription}>{item.description}</p>
                  <p style={styles.itemPrice}>価格: {item.price}円</p>

                  {!isSelected ? (
                    <button onClick={() => handleSelectItem(item.id)} style={styles.buttonPrimary}>
                      選択
                    </button>
                  ) : (
                    <div>
                      <div style={styles.quantityControl}>
                        <button onClick={() => handleUpdateQuantity(item.id, -1)} style={styles.buttonCalc} disabled={quantity <= 1}>-</button>
                        <span style={styles.quantityText}>数量: {quantity}</span>
                        <button onClick={() => handleUpdateQuantity(item.id, 1)} style={styles.buttonCalc} disabled={quantity >= 5}>+</button>
                      </div>
                      <p style={styles.subtotalText}>小計: {subtotal}円</p>
                      <button onClick={() => handleRemoveItem(item.id)} style={styles.buttonDangerSmall}>
                        選択解除
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ページネーション操作 */}
          <div style={styles.paginationContainer}>
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              style={styles.buttonNav}
            >
              前へ
            </button>
            <span style={styles.pageInfo}>
              {currentPage} / {totalPages} ページ
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              style={styles.buttonNav}
            >
              次へ
            </button>
          </div>

          <hr style={styles.hr} />
          <button onClick={handleGoToConfirm} style={styles.buttonSuccessLarge}>
            注文確認へ進む
          </button>
        </div>
      )}

      {/* (2) 注文確認画面 */}
      {screen === 2 && (
        <div>
          <h2>【注文確認】</h2>
          <table style={styles.table}>
            <thead>
              <tr style={styles.tableHeader}>
                <th style={styles.tableCell}>メニュー名</th>
                <th style={styles.tableCell}>単価</th>
                <th style={styles.tableCell}>数量</th>
                <th style={styles.tableCell}>小計</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(selectedItems).map(([id, qty]) => {
                const item = menus.find((m) => m.id === parseInt(id));
                if (!item) return null;
                return (
                  <tr key={id} style={styles.tableRow}>
                    <td style={styles.tableCell}>{item.name}</td>
                    <td style={styles.tableCell}>{item.price}円</td>
                    <td style={styles.tableCell}>{qty}</td>
                    <td style={styles.tableCell}>{item.price * qty}円</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <h3 style={styles.totalAmount}>合計金額: {calculateTotal()}円</h3>

          <div style={styles.buttonGroup}>
            <button onClick={() => setScreen(1)} style={styles.buttonSecondary}>
              選択画面に戻る
            </button>
            <button onClick={handleOrderSubmit} style={styles.buttonSuccessLarge}>
              注文確定
            </button>
          </div>
        </div>
      )}

      {/* (3) 注文完了画面 */}
      {screen === 3 && (
        <div style={styles.successContainer}>
          <h2>【注文完了】</h2>
          <p style={styles.successMessage}>{orderResult.message}</p>
          <div style={styles.resultBox}>
            <p style={styles.resultText}><strong>注文番号:</strong> {orderResult.orderNo}</p>
            <p style={styles.resultText}><strong>合計金額:</strong> {orderResult.totalAmount}円</p>
          </div>
          <button
            onClick={() => {
              setSelectedItems({});
              setScreen(1);
            }}
            style={styles.buttonPrimary}
          >
            新しく注文する
          </button>
        </div>
      )}

      {/* (4) エラー画面 */}
      {screen === 4 && (
        <div style={styles.errorContainer}>
          <h2>【エラー発生】</h2>
          <p style={styles.errorMessage}>{errorMessage}</p>
          <div style={styles.buttonGroup}>
            <button onClick={() => setScreen(1)} style={styles.buttonPrimary}>
              メニュー選択画面へ戻る
            </button>
            <button onClick={() => setScreen(0)} style={styles.buttonSecondary}>
              初期設定画面へ戻る
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// スタイリング要件 (インラインスタイル)
// ==========================================
const styles = {
  container: {
    textAlign: "center",
    padding: "30px",
    fontFamily: "'Helvetica Neue', Arial, sans-serif",
    maxWidth: "800px",
    margin: "0 auto",
    color: "#333"
  },
  mainTitle: {
    fontSize: "32px",
    color: "#da291c" // マクドナルド風レッド
  },
  hr: {
    margin: "20px 0",
    border: "0",
    borderTop: "2px solid #eee"
  },
  formGroup: {
    margin: "15px 0",
    display: "flex",
    justifyContent: "center",
    alignItems: "center"
  },
  label: {
    fontSize: "18px",
    fontWeight: "bold",
    width: "180px",
    textAlign: "right",
    marginRight: "10px"
  },
  input: {
    fontSize: "18px",
    padding: "8px",
    width: "250px",
    borderRadius: "4px",
    border: "1px solid #ccc"
  },
  cardContainer: {
    display: "flex",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: "20px",
    margin: "20px 0"
  },
  card: {
    border: "2px solid #ffbc0d", // マクドナルド風ゴールド
    borderRadius: "12px",
    padding: "20px",
    width: "220px",
    boxShadow: "0 4px 8px rgba(0,0,0,0.1)",
    backgroundColor: "#fff"
  },
  image: {
    width: "100%",
    height: "120px",
    objectFit: "cover",
    borderRadius: "8px",
    marginBottom: "10px"
  },
  noImage: {
    width: "100%",
    height: "120px",
    backgroundColor: "#eee",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "8px",
    marginBottom: "10px",
    fontSize: "16px",
    color: "#777",
    fontWeight: "bold"
  },
  itemName: {
    fontSize: "20px",
    margin: "10px 0 5px 0"
  },
  itemDescription: {
    fontSize: "14px",
    color: "#666",
    height: "40px",
    margin: "0 0 10px 0"
  },
  itemPrice: {
    fontSize: "18px",
    fontWeight: "bold",
    color: "#da291c",
    margin: "5px 0 12px 0"
  },
  quantityControl: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    margin: "10px 0"
  },
  buttonCalc: {
    fontSize: "20px",
    width: "35px",
    height: "35px",
    cursor: "pointer",
    backgroundColor: "#ffbc0d",
    border: "none",
    borderRadius: "4px",
    fontWeight: "bold"
  },
  quantityText: {
    fontSize: "18px",
    margin: "0 15px",
    fontWeight: "bold"
  },
  subtotalText: {
    fontSize: "16px",
    fontWeight: "bold",
    margin: "5px 0"
  },
  paginationContainer: {
    margin: "25px 0",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "20px"
  },
  pageInfo: {
    fontSize: "18px",
    fontWeight: "bold"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    margin: "20px 0",
    fontSize: "18px"
  },
  tableHeader: {
    backgroundColor: "#ffbc0d",
    color: "#333"
  },
  tableRow: {
    borderBottom: "1px solid #ddd"
  },
  tableCell: {
    padding: "12px",
    textAlign: "center"
  },
  totalAmount: {
    fontSize: "26px",
    color: "#da291c",
    margin: "20px 0",
    textAlign: "right"
  },
  buttonGroup: {
    display: "flex",
    justifyContent: "center",
    gap: "20px",
    marginTop: "20px"
  },
  successContainer: {
    padding: "20px",
    backgroundColor: "#f9f9f9",
    borderRadius: "8px"
  },
  successMessage: {
    fontSize: "22px",
    color: "green",
    fontWeight: "bold"
  },
  resultBox: {
    border: "1px solid #ccc",
    padding: "15px",
    display: "inline-block",
    textAlign: "left",
    margin: "15px 0",
    backgroundColor: "#fff",
    borderRadius: "6px"
  },
  resultText: {
    fontSize: "18px",
    margin: "5px 0"
  },
  errorContainer: {
    padding: "20px",
    backgroundColor: "#fff0f0",
    borderRadius: "8px",
    border: "1px solid #ffcccc"
  },
  errorMessage: {
    fontSize: "20px",
    color: "#da291c",
    fontWeight: "bold",
    margin: "15px 0"
  },

  // 基本ボタン集
  buttonPrimary: {
    fontSize: "18px",
    padding: "10px 20px",
    backgroundColor: "#ffbc0d",
    color: "#333",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "bold"
  },
  buttonSuccess: {
    fontSize: "18px",
    padding: "10px 25px",
    backgroundColor: "#28a745",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
    fontWeight: "bold"
  },
  buttonSuccessLarge: {
    fontSize: "22px",
    padding: "12px 35px",
    backgroundColor: "#28a745",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "bold"
  },
  buttonSecondary: {
    fontSize: "18px",
    padding: "10px 20px",
    backgroundColor: "#6c757d",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer"
  },
  buttonDangerSmall: {
    fontSize: "14px",
    padding: "5px 10px",
    backgroundColor: "#dc3545",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    marginTop: "5px"
  },
  buttonNav: {
    fontSize: "16px",
    padding: "8px 16px",
    backgroundColor: "#333",
    color: "#fff",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer"
  }
};
